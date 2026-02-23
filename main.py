from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from pathlib import Path
import subprocess
import shutil
import threading
import re
import math
import json
import numpy as np
from groq import Groq

# Core Pymatgen only (No external analysis libs required)
from pymatgen.core import Structure, Composition

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===== CONFIG =====
MATTERGEN_ROOT = Path("/home/cpad/mattergen")
OUTPUT_DIR = MATTERGEN_ROOT / "outputs"

# ===== LLM CONFIGURATION (OPENROUTER) =====
# API_KEY = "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" 
# BASE_URL = "https://openrouter.ai/api/v1"
# LLM_MODEL_NAME = "meta-llama/llama-3.1-8b-instruct:free"

# # Initialize Client
# try:
#     llm_client = Groq(api_key=API_KEY, base_url=BASE_URL)
#     print("✅ LLM Client initialized via OpenRouter")
# except Exception as e:
#     print(f"⚠️ LLM Client failed: {e}")
#     llm_client = None
client = Groq(api_key=os.environ.get("GROQ_API_KEY"))
# ===== GLOBAL STATE =====
job_running = False
progress_percent = 0

# ===== REQUEST SCHEMA FOR GENERATION =====
class GenerateParams(BaseModel):
    model_name: str = "mattergen_base"
    batch_size: int = 16
    guidance_factor: float = 2.0
    # Conditional Properties
    chemical_system: Optional[str] = None
    space_group: Optional[int] = None
    dft_mag_density: Optional[float] = None
    band_gap: Optional[float] = None
    bulk_modulus: Optional[float] = None
    hhi_score: Optional[float] = None
    energy_above_hull: Optional[float] = None


# ===== GEOMETRY CLASSIFIER (Math-Based / No Libraries) =====
def identify_crystal_system(a, b, c, alpha, beta, gamma):
    """
    Determines Crystal System based on Lattice Parameters geometry.
    Tolerances are loose (0.5A, 3.0deg) to catch 'messy' AI crystals.
    """
    len_tol = 0.5  # Angstrom
    ang_tol = 3.0  # Degrees
    
    is_90 = lambda x: abs(x - 90) < ang_tol
    is_120 = lambda x: abs(x - 120) < ang_tol
    all_90 = is_90(alpha) and is_90(beta) and is_90(gamma)

    a_eq_b = abs(a - b) < len_tol
    b_eq_c = abs(b - c) < len_tol
    a_eq_c = abs(a - c) < len_tol

    if all_90 and a_eq_b and b_eq_c: return "Cubic", "Pm-3m*"
    if all_90 and (a_eq_b or b_eq_c or a_eq_c): return "Tetragonal", "P4/mmm*"
    if a_eq_b and is_90(alpha) and is_90(beta) and is_120(gamma): return "Hexagonal", "P6/mmm*"
    if all_90: return "Orthorhombic", "Pmmm*"
    
    angles_90 = sum([is_90(alpha), is_90(beta), is_90(gamma)])
    if angles_90 >= 2: return "Monoclinic", "P2/m*"
    return "Triclinic", "P1"

def parse_manual_lattice(cif_text):
    def get_val(key):
        match = re.search(key + r"\s+([\d\.]+)", cif_text)
        return float(match.group(1)) if match else 0.0

    a = get_val("_cell_length_a")
    b = get_val("_cell_length_b")
    c = get_val("_cell_length_c")
    alpha = get_val("_cell_angle_alpha") or 90.0
    beta = get_val("_cell_angle_beta") or 90.0
    gamma = get_val("_cell_angle_gamma") or 90.0
    return a, b, c, alpha, beta, gamma

# ===== HELPER: GENERATE DESCRIPTION =====
class DescriptionRequest(BaseModel):
    formula: str
    sys_name: str
    sg_name: str

# 2. Update the endpoint to expect this model
@app.post("/generate_description")
async def generate_description(req: DescriptionRequest):
    if not client: 
        return {"error": "Description unavailable (LLM client not configured)."}
    
    # 3. Access the variables using req.variable_name
    crystal_context = f"{req.sys_name}" if req.sys_name and req.sys_name != "-" else "an unknown crystal system"
    space_group_context = f"(Space Group: {req.sg_name})" if req.sg_name and req.sg_name != "-" else ""

    try:
        prompt = f"""
        You are a materials scientist. Analyze the hypothetical material {req.formula} with {crystal_context} {space_group_context}.
        
        Task: Write a scientifically accurate description in exactly 3 short sentences. 
        Focus on:
        1. Likely chemical family.
        2. Potential applications.
        3. Structural stability.
        
        Constraints: Do NOT use introductory phrases like "Here is the description." Be highly concise and direct.
        """
        completion = client.chat.completions.create(model="llama-3.1-8b-instant",
            messages=[{"role": "user", "content": prompt}]
        )
       
        # 4. Return as a JSON object so the frontend can easily parse it
        return {"description": completion.choices[0].message.content.strip()}
        
    except Exception as e:
        print(f"LLM Error: {e}")
        return {"error": "Could not generate description due to an API error."}

def normalize_chemical_system(chem_sys: str) -> str:
    """Converts 'li-o' to 'Li-O', 'NA-CL' to 'Na-Cl', etc."""
    if not chem_sys:
        return chem_sys
    
    # Split by hyphen, capitalize first letter of each part, and rejoin
    parts = chem_sys.split('-')
    normalized_parts = [part.capitalize() for part in parts if part]
    return '-'.join(normalized_parts)

# ===== ROUTES =====
@app.get("/")
def root(): return {"message": "MatterGen backend running"}

@app.post("/generate")
def generate(params: GenerateParams = None):
    # Allow empty body for backward compatibility
    if params is None:
        params = GenerateParams()
        
    global job_running
    if job_running: return {"status": "already_running"}
    
    # 1. Dynamically build the conditions dictionary based on frontend inputs
    conditions = {}
    if params.chemical_system: 
        cleaned_chem_sys = normalize_chemical_system(params.chemical_system)
        conditions["chemical_system"] = cleaned_chem_sys
    if params.space_group: conditions["space_group"] = params.space_group
    if params.dft_mag_density is not None: conditions["dft_mag_density"] = params.dft_mag_density
    if params.band_gap is not None: conditions["dft_band_gap"] = params.band_gap
    if params.bulk_modulus is not None: conditions["ml_bulk_modulus"] = params.bulk_modulus
    if params.hhi_score is not None: conditions["hhi_score"] = params.hhi_score
    if params.energy_above_hull is not None: conditions["energy_above_hull"] = params.energy_above_hull

    # 2. Build the exact terminal command
    cmd = [
        "python", "-m", "mattergen.scripts.generate", "outputs",
        "--pretrained_name", params.model_name,
        "--batch_size", str(params.batch_size)
    ]
    
    # Add conditional formatting if properties were provided
    if conditions:
        # Converts dict to a string that the Python CLI can parse safely (e.g. "{'dft_mag_density': 0.15}")
        cond_str = json.dumps(conditions).replace('"', "'")
        cmd.extend([
            "--properties_to_condition_on", cond_str,
            "--diffusion_guidance_factor", str(params.guidance_factor)
        ])

    def run_mattergen(execution_cmd):
        global job_running, progress_percent
        job_running = True
        progress_percent = 0
        
        if OUTPUT_DIR.exists():
            for item in OUTPUT_DIR.iterdir():
                if item.is_dir(): shutil.rmtree(item)
                else: item.unlink()

        try:
            print(f"Executing: {' '.join(execution_cmd)}")
            proc = subprocess.Popen(
                execution_cmd, cwd=str(MATTERGEN_ROOT),
                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True
            )
            for line in proc.stdout:
                print(line, end="")
                match = re.search(r"(\d+)%", line)
                if match: progress_percent = int(match.group(1))
            proc.wait()
        except Exception as e:
            print(f"Gen Error: {e}")
        finally:
            progress_percent = 100
            job_running = False

    # 3. Start the process in the background
    thread = threading.Thread(target=run_mattergen, args=(cmd,))
    thread.start()
    
    return {"status": "started", "command_executed": " ".join(cmd)}

@app.get("/status")
def status():
    return {"running": job_running, "progress": progress_percent}

@app.get("/materials")
def materials():
    extract_dir = OUTPUT_DIR / "extracted"
    zip_path = OUTPUT_DIR / "generated_crystals_cif.zip"

    if zip_path.exists() and not extract_dir.exists():
        extract_dir.mkdir(parents=True, exist_ok=True)
        import zipfile
        try:
            with zipfile.ZipFile(zip_path, 'r') as z: z.extractall(extract_dir)
        except: pass

    if not extract_dir.exists(): return {"materials": []}
    
    files = sorted(list(extract_dir.glob("*.cif")))
    materials_list = []

    for file in files:
        mat_data = {
            "name": file.stem, "path": str(file), 
            "formula": "Error", "crystal_system": "-", "space_group_symbol": "-"
        }
        try:
            struct = Structure.from_file(file)
            comp = struct.composition
            lat = struct.lattice
            sys_name, sg_name = identify_crystal_system(lat.a, lat.b, lat.c, lat.alpha, lat.beta, lat.gamma)
            fracts = [f"{e}: {amt/comp.num_atoms:.2f}" for e, amt in comp.get_el_amt_dict().items()]
            mat_data.update({
                "formula": comp.reduced_formula,
                "reduced_formula": comp.reduced_formula,
                "number_of_elements": len(comp.elements),
                "crystal_system": sys_name,
                "space_group_symbol": sg_name,
                "elemental_fraction_vector": ", ".join(fracts),
                "average_electronegativity": comp.average_electroneg if not math.isnan(comp.average_electroneg) else 0.0,
                "valence_electron_count": int(comp.total_electrons)
            })
        except:
            try:
                with open(file, 'r') as f: content = f.read()
                a, b, c, al, be, ga = parse_manual_lattice(content)
                sys_name, sg_name = identify_crystal_system(a, b, c, al, be, ga)
                match = re.search(r"_chemical_formula_sum\s+[\"']?([A-Za-z0-9\s]+)[\"']?", content)
                form = match.group(1) if match else "Unknown"
                mat_data.update({"formula": form, "crystal_system": sys_name, "space_group_symbol": sg_name})
            except: pass
        materials_list.append(mat_data)
    return {"materials": materials_list}

# @app.get("/material/{name}")
# def material_details(name: str):
    extract_dir = OUTPUT_DIR / "extracted"
    target_file = extract_dir / f"{name}.cif"
    if not target_file.exists(): return {"error": "Not found"}

    # Initialize defaults
    a = b = c = 0.0
    alpha = beta = gamma = 90.0
    volume = density = 0.0
    formula = name
    chemical_system = "-"
    elements_list = []
    
    atomic_positions = []
    avg_bond_length = 0.0
    nearest_neighbors_str = "N/A"
    coordination_str = "N/A"

    # 1. BULLETPROOF MANUAL FALLBACK (Extracts values directly from CIF text)
    try:
        with open(target_file, "r") as f:
            cif_text = f.read()

        def get_val(key):
            match = re.search(key + r"\s+([\d\.]+)", cif_text)
            return float(match.group(1)) if match else 0.0

        a, b, c = get_val("_cell_length_a"), get_val("_cell_length_b"), get_val("_cell_length_c")
        alpha = get_val("_cell_angle_alpha") or 90.0
        beta = get_val("_cell_angle_beta") or 90.0
        gamma = get_val("_cell_angle_gamma") or 90.0

        # Formula & Chemical System fallback
        form_match = re.search(r"_chemical_formula_sum\s+['\"]?([^'\"]+)['\"]?", cif_text)
        if form_match:
            formula = form_match.group(1).strip()
            elements_list = list(set(re.findall(r"([A-Z][a-z]?)", formula)))
            chemical_system = "-".join(sorted(elements_list))

        # Atomic Positions fallback
        block_match = re.search(r"_atom_site_occupancy\s*\n(.*)", cif_text, re.DOTALL)
        if block_match:
            for line in block_match.group(1).strip().split('\n'):
                parts = line.split()
                if len(parts) >= 7 and re.match(r"^[A-Z][a-z]?$", parts[0]):
                    atomic_positions.append({
                        "element": parts[0],
                        "x": round(float(parts[3]), 4),
                        "y": round(float(parts[4]), 4),
                        "z": round(float(parts[5]), 4)
                    })
                else: break
    except Exception as e:
        print(f"Manual parsing error: {e}")

    # 2. PYMATGEN PARSING (Calculates bonds/density - overrides fallbacks if successful)
    try:
        # Using CifParser with occupancy_tolerance to prevent AI-CIF crashes
        from pymatgen.io.cif import CifParser
        parser = CifParser(target_file, occupancy_tolerance=10.0) 
        struct = parser.get_structures(primitive=False)[0]
        comp = struct.composition
        lat = struct.lattice
        
        a, b, c = lat.a, lat.b, lat.c
        alpha, beta, gamma = lat.alpha, lat.beta, lat.gamma
        volume = round(struct.volume, 2)
        density = round(struct.density, 3)
        formula = comp.reduced_formula
        chemical_system = comp.chemical_system
        elements_list = [str(e) for e in comp.elements]
        
        atomic_positions = []
        for site in struct:
            atomic_positions.append({
                "element": site.species_string,
                "x": round(site.frac_coords[0], 4),
                "y": round(site.frac_coords[1], 4),
                "z": round(site.frac_coords[2], 4)
            })

        bond_dists = []
        coord_counts = {}
        for site in struct:
            neighbors = struct.get_neighbors(site, r=3.0) 
            if neighbors:
                min_d = min([nn.nn_distance for nn in neighbors])
                bonded = [nn for nn in neighbors if nn.nn_distance <= min_d * 1.2]
                el = site.species_string
                if el not in coord_counts: coord_counts[el] = []
                coord_counts[el].append(len(bonded))
                bond_dists.extend([nn.nn_distance for nn in bonded])

        if bond_dists: avg_bond_length = round(sum(bond_dists) / len(bond_dists), 3)

        coord_summaries, nn_summaries = [], []
        for el, counts in coord_counts.items():
            avg_c = round(sum(counts) / len(counts), 1)
            coord_summaries.append(f"{el}: {avg_c}")
            nn_summaries.append(f"{el}: ~{int(round(avg_c))} atoms")
            
        if coord_summaries: coordination_str = ", ".join(coord_summaries)
        if nn_summaries: nearest_neighbors_str = ", ".join(nn_summaries)

    except Exception as e:
        print(f"Pymatgen parsing error (falling back to direct text extraction): {e}")

    # 3. FINAL RESPONSE FORMATTING
    sys_name, sg_name = identify_crystal_system(a, b, c, alpha, beta, gamma)
    
    try:
        description = generate_description(formula, sys_name, sg_name)
    except:
        description = "Description unavailable."

    # Kept your exact JSON keys so the UI maps perfectly
    lattice_obj = {
        "a": round(a, 3) if a else 0, "b": round(b, 3) if b else 0, "c": round(c, 3) if c else 0,
        "alpha": round(alpha, 1) if alpha else 0, "beta": round(beta, 1) if beta else 0, "gamma": round(gamma, 1) if gamma else 0,
        "angles": f"{round(alpha, 1)}°, {round(beta, 1)}°, {round(gamma, 1)}°",
        "volume": volume if volume > 0 else "N/A", 
        "density": density if density > 0 else "N/A", 
        "Z": 1
    }

    return {
        "name": name, "formula": formula, "description": description,
        "crystal_system": sys_name, "space_group": sg_name, 
        "lattice": lattice_obj, 
        "section_lattice": lattice_obj,
        "section_symmetry": {"crystal_system": sys_name, "space_group": sg_name, "point_group": "-"},
        "section_chemistry": {"chemical_system": chemical_system, "formula_pretty": formula, "elements": elements_list},
        "section_geometry": {
            "avg_bond_length": f"{avg_bond_length} Å" if avg_bond_length > 0 else "N/A", 
            "nearest_neighbors": nearest_neighbors_str,
            "coordination": coordination_str
        },
        "section_descriptors": {"packing_fraction": 0, "structural_complexity": 0},
        "atomic_positions": atomic_positions 
    }

@app.get("/material/{name}")
def material_details(name: str):
    extract_dir = OUTPUT_DIR / "extracted"
    target_file = extract_dir / f"{name}.cif"
    if not target_file.exists(): return {"error": "Not found"}

    # Initialize defaults
    a = b = c = 0.0
    alpha = beta = gamma = 90.0
    volume = density = 0.0
    formula = name
    chemical_system = "-"
    elements_list = []
    
    atomic_positions = []
    avg_bond_length = 0.0
    nearest_neighbors_str = "N/A"
    coordination_str = "N/A"

    # ===== DFT PROPERTIES (CHGNet via subprocess in chgnet_env) =====
    dft_properties = {
        "total_energy": "N/A",
        "formation_energy": "N/A",
        "max_force": "N/A",
        "max_stress": "N/A",
        "stability_label": "N/A",
        "is_stable": None
    }

    try:
        dft_script = Path("/home/cpad/mattergen/DFT/dft.py")
        chgnet_python = Path("/home/cpad/chgnet_env/bin/python")

        if dft_script.exists() and chgnet_python.exists():
            proc = subprocess.run(
                [str(chgnet_python), str(dft_script), str(target_file)],
                capture_output=True, text=True, timeout=120
            )
            output = proc.stdout + proc.stderr

            def extract_float(pattern, text):
                m = re.search(pattern, text)
                return float(m.group(1)) if m else None

            total_e   = extract_float(r"Total energy:\s+([-\d.]+)\s+eV/atom", output)
            form_e    = extract_float(r"Formation energy:\s+([-\d.]+)\s+eV/atom", output)
            max_force = extract_float(r"Max force:\s+([\d.]+)\s+eV/Å", output)
            max_stress= extract_float(r"Max stress:\s+([\d.]+)\s+GPa", output)
            stab_m    = re.search(r"Stability:\s+(.+)", output)

            if total_e is not None:
                stability_label = stab_m.group(1).strip() if stab_m else "N/A"
                dft_properties = {
                    "total_energy":     f"{total_e:.4f} eV/atom",
                    "formation_energy": f"{form_e:.4f} eV/atom" if form_e is not None else "N/A",
                    "max_force":        f"{max_force:.6f} eV/Å"  if max_force is not None else "N/A",
                    "max_stress":       f"{max_stress:.4f} GPa"  if max_stress is not None else "N/A",
                    "stability_label":  stability_label,
                    "is_stable":        form_e < 0 if form_e is not None else None
                }
            else:
                print(f"CHGNet output could not be parsed:\n{output}")

    except subprocess.TimeoutExpired:
        print(f"CHGNet timed out for {name}")
        dft_properties["stability_label"] = "Timed out"
    except Exception as e:
        print(f"CHGNet subprocess error: {e}")

    # 1. BULLETPROOF MANUAL FALLBACK
    try:
        with open(target_file, "r") as f:
            cif_text = f.read()

        def get_val(key):
            match = re.search(key + r"\s+([\d\.]+)", cif_text)
            return float(match.group(1)) if match else 0.0

        a, b, c = get_val("_cell_length_a"), get_val("_cell_length_b"), get_val("_cell_length_c")
        alpha = get_val("_cell_angle_alpha") or 90.0
        beta  = get_val("_cell_angle_beta")  or 90.0
        gamma = get_val("_cell_angle_gamma") or 90.0

        form_match = re.search(r"_chemical_formula_sum\s+['\"]?([^'\"]+)['\"]?", cif_text)
        if form_match:
            formula = form_match.group(1).strip()
            elements_list = list(set(re.findall(r"([A-Z][a-z]?)", formula)))
            chemical_system = "-".join(sorted(elements_list))

        block_match = re.search(r"_atom_site_occupancy\s*\n(.*)", cif_text, re.DOTALL)
        if block_match:
            for line in block_match.group(1).strip().split('\n'):
                parts = line.split()
                if len(parts) >= 7 and re.match(r"^[A-Z][a-z]?$", parts[0]):
                    atomic_positions.append({
                        "element": parts[0],
                        "x": round(float(parts[3]), 4),
                        "y": round(float(parts[4]), 4),
                        "z": round(float(parts[5]), 4)
                    })
                else: break
    except Exception as e:
        print(f"Manual parsing error: {e}")

    # 2. PYMATGEN PARSING
    try:
        from pymatgen.io.cif import CifParser
        parser = CifParser(target_file, occupancy_tolerance=10.0)
        struct = parser.get_structures(primitive=False)[0]
        comp = struct.composition
        lat  = struct.lattice

        a, b, c = lat.a, lat.b, lat.c
        alpha, beta, gamma = lat.alpha, lat.beta, lat.gamma
        volume  = round(struct.volume, 2)
        density = round(struct.density, 3)
        formula = comp.reduced_formula
        chemical_system = comp.chemical_system
        elements_list = [str(e) for e in comp.elements]

        atomic_positions = []
        for site in struct:
            atomic_positions.append({
                "element": site.species_string,
                "x": round(site.frac_coords[0], 4),
                "y": round(site.frac_coords[1], 4),
                "z": round(site.frac_coords[2], 4)
            })

        bond_dists = []
        coord_counts = {}
        for site in struct:
            neighbors = struct.get_neighbors(site, r=3.0)
            if neighbors:
                min_d  = min([nn.nn_distance for nn in neighbors])
                bonded = [nn for nn in neighbors if nn.nn_distance <= min_d * 1.2]
                el = site.species_string
                if el not in coord_counts: coord_counts[el] = []
                coord_counts[el].append(len(bonded))
                bond_dists.extend([nn.nn_distance for nn in bonded])

        if bond_dists: avg_bond_length = round(sum(bond_dists) / len(bond_dists), 3)

        coord_summaries, nn_summaries = [], []
        for el, counts in coord_counts.items():
            avg_c = round(sum(counts) / len(counts), 1)
            coord_summaries.append(f"{el}: {avg_c}")
            nn_summaries.append(f"{el}: ~{int(round(avg_c))} atoms")

        if coord_summaries: coordination_str = ", ".join(coord_summaries)
        if nn_summaries:    nearest_neighbors_str = ", ".join(nn_summaries)

    except Exception as e:
        print(f"Pymatgen parsing error: {e}")

    # 3. FINAL RESPONSE
    sys_name, sg_name = identify_crystal_system(a, b, c, alpha, beta, gamma)

    try:
        description = generate_description(formula, sys_name, sg_name)
    except:
        description = "Description unavailable."

    lattice_obj = {
        "a": round(a, 3) if a else 0, "b": round(b, 3) if b else 0, "c": round(c, 3) if c else 0,
        "alpha": round(alpha, 1) if alpha else 0, "beta": round(beta, 1) if beta else 0, "gamma": round(gamma, 1) if gamma else 0,
        "angles": f"{round(alpha, 1)}°, {round(beta, 1)}°, {round(gamma, 1)}°",
        "volume":  volume  if volume  > 0 else "N/A",
        "density": density if density > 0 else "N/A",
        "Z": 1
    }

    return {
        "name": name, "formula": formula, "description": description,
        "crystal_system": sys_name, "space_group": sg_name,
        "lattice": lattice_obj,
        "section_lattice": lattice_obj,
        "section_symmetry":  {"crystal_system": sys_name, "space_group": sg_name, "point_group": "-"},
        "section_chemistry": {"chemical_system": chemical_system, "formula_pretty": formula, "elements": elements_list},
        "section_geometry": {
            "avg_bond_length":    f"{avg_bond_length} Å" if avg_bond_length > 0 else "N/A",
            "nearest_neighbors":  nearest_neighbors_str,
            "coordination":       coordination_str
        },
        "section_descriptors": {"packing_fraction": 0, "structural_complexity": 0},
        # ===== NEW: DFT/CHGNet Properties =====
        "section_dft": dft_properties,
        "atomic_positions": atomic_positions
    }

@app.get("/material_cif/{name}")
def material_cif(name: str):
    target_file = OUTPUT_DIR / "extracted" / f"{name}.cif"
    if target_file.exists():
        with open(target_file, "r") as f: return {"cif": f.read()}
    return {"error": "Not found"}