# from fastapi import FastAPI, Header, HTTPException, Depends
# from fastapi.middleware.cors import CORSMiddleware
# from pydantic import BaseModel
# from typing import Optional, List
# from pathlib import Path
# import subprocess
# import shutil
# import threading
# import re
# import math
# import json
# import numpy as np
# import uuid
# from groq import Groq
# from dotenv import load_dotenv
# import os
# from datetime import datetime
# from fastapi.responses import FileResponse

# from pymatgen.core import Structure, Composition

# # ===== AUTH MODELS & STORAGE =====
# USERS_FILE = Path("users.json")

# class UserRegister(BaseModel):
#     name: str
#     email: str
#     password: str

# class UserLogin(BaseModel):
#     email: str
#     password: str

# class UserUpdate(BaseModel):
#     name: Optional[str] = None
#     bio: Optional[str] = None
#     institution: Optional[str] = None

# class User(BaseModel):
#     id: str
#     name: str
#     email: str
#     bio: Optional[str] = ""
#     institution: Optional[str] = ""
#     created_at: str
#     history: List[dict] = []

# def load_users():
#     if not USERS_FILE.exists():
#         return {}
#     with open(USERS_FILE, "r") as f:
#         return json.load(f)

# def save_users(users):
#     with open(USERS_FILE, "w") as f:
#         json.dump(users, f, indent=4)

# def get_current_user(authorization: Optional[str] = Header(None)):
#     if not authorization or not authorization.startswith("Bearer "):
#         raise HTTPException(status_code=401, detail="Missing or invalid token")
#     token = authorization.split(" ")[1]
#     users = load_users()
#     for user_id, user_data in users.items():
#         if user_data.get("token") == token:
#             return user_data
#     raise HTTPException(status_code=401, detail="Invalid token")

# app = FastAPI()

# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=["*"],
#     allow_credentials=True,
#     allow_methods=["*"],
#     allow_headers=["*"],
# )

# # ===== CONFIG =====
# MATTERGEN_ROOT  = Path("/home/cpad/mattergen")
# OUTPUT_DIR      = MATTERGEN_ROOT / "outputs"
# EVALUATE_SCRIPT = MATTERGEN_ROOT / "mattergen" / "scripts" / "evaluate.py"

# load_dotenv()
# client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

# # ===== MODEL FOLDER NAME MAP =====
# MODEL_FOLDER_MAP = {
#     "mattergen_base":                           "Base Model",
#     "chemical_system":                          "Chemical System",
#     "space_group":                              "Space Group",
#     "dft_mag_density":                          "Magnetic Density (DFT)",
#     "dft_band_gap":                             "Band Gap (DFT)",
#     "ml_bulk_modulus":                          "Bulk Modulus (ML)",
#     "dft_mag_density_hhi_score":                "Magnetic Density & HHI",
#     "chemical_system_energy_above_hull":        "Chemical System & Energy",
#     "battery_e_above_hull_bg_fe_per_atom":      "Energy Above Hull & Band Gap & Formation Energy",
#     "chemicalsystem_bg_eah_feperatom":          "Chemical System & Band Gap & Energy Above Hull & Formation Energy",
#     "chemsys_bg_eah_feperatom_specificcapacity": "Chemical System & Band Gap & Energy Above Hull & Formation Energy & Specific Capacity",
# }

# # ===== GLOBAL STATE =====
# job_running      = False
# progress_percent = 0
# logs_output      = []
# job_error: Optional[str] = None

# current_extract_dir: Optional[Path] = None
# current_job_out_dir: Optional[Path] = None

# # ===== EVALUATE GLOBAL STATE =====
# eval_running  = False
# eval_progress = 0
# eval_logs: list = []
# eval_error: Optional[str] = None
# eval_metrics: Optional[dict] = None   # parsed S.U.N.V metrics


# # ===== REQUEST SCHEMA =====
# class GenerateParams(BaseModel):
#     model_name: str = "mattergen_base"
#     batch_size: int = 16
#     guidance_factor: float = 2.0
#     chemical_system: Optional[str] = None
#     space_group: Optional[int] = None
#     dft_mag_density: Optional[float] = None
#     band_gap: Optional[float] = None
#     bulk_modulus: Optional[float] = None
#     hhi_score: Optional[float] = None
#     energy_above_hull: Optional[float] = None
#     formation_energy_per_atom: Optional[float] = None
#     specific_capacity_mAh_g: Optional[float] = None


# # ===== GEOMETRY CLASSIFIER =====
# def identify_crystal_system(a, b, c, alpha, beta, gamma):
#     len_tol = 0.5
#     ang_tol = 3.0
#     is_90  = lambda x: abs(x - 90)  < ang_tol
#     is_120 = lambda x: abs(x - 120) < ang_tol
#     all_90 = is_90(alpha) and is_90(beta) and is_90(gamma)
#     a_eq_b = abs(a - b) < len_tol
#     b_eq_c = abs(b - c) < len_tol
#     a_eq_c = abs(a - c) < len_tol
#     if all_90 and a_eq_b and b_eq_c:               return "Cubic",        "Pm-3m*"
#     if all_90 and (a_eq_b or b_eq_c or a_eq_c):    return "Tetragonal",   "P4/mmm*"
#     if a_eq_b and is_90(alpha) and is_90(beta) and is_120(gamma):
#                                                     return "Hexagonal",    "P6/mmm*"
#     if all_90:                                      return "Orthorhombic", "Pmmm*"
#     angles_90 = sum([is_90(alpha), is_90(beta), is_90(gamma)])
#     if angles_90 >= 2:                              return "Monoclinic",   "P2/m*"
#     return "Triclinic", "P1"

# def parse_manual_lattice(cif_text):
#     def get_val(key):
#         match = re.search(key + r"\s+([\d\.]+)", cif_text)
#         return float(match.group(1)) if match else 0.0
#     a     = get_val("_cell_length_a")
#     b     = get_val("_cell_length_b")
#     c     = get_val("_cell_length_c")
#     alpha = get_val("_cell_angle_alpha") or 90.0
#     beta  = get_val("_cell_angle_beta")  or 90.0
#     gamma = get_val("_cell_angle_gamma") or 90.0
#     return a, b, c, alpha, beta, gamma


# # ===== SUNV METRIC PARSER =====
# def parse_sunv_metrics(log_lines: list) -> dict:
#     """
#     Scan evaluate.py stdout for S.U.N.V lines in both raw and JSON formats.
#     Returns dict with keys stability/uniqueness/novelty/validity as 0-100 floats.
#     """
#     metrics = {"stability": None, "uniqueness": None, "novelty": None, "validity": None}
    
#     # Updated regex to handle JSON quotes and target the specific metrics
#     patterns = {
#         "validity":   re.compile(r"(?:avg_structure_validity|validity)[\"']?\s*[:\=]\s*([\d.]+)\s*%?", re.IGNORECASE),
#         "novelty":    re.compile(r"(?:frac_novel_structures|novelty)[\"']?\s*[:\=]\s*([\d.]+)\s*%?", re.IGNORECASE),
#         "uniqueness": re.compile(r"(?:frac_unique_structures|uniqueness)[\"']?\s*[:\=]\s*([\d.]+)\s*%?", re.IGNORECASE),
#         "stability":  re.compile(r"(?:frac_stable_structures|stability)[\"']?\s*[:\=]\s*([\d.]+)\s*%?",  re.IGNORECASE),
#     }
    
#     for line in log_lines:
#         for key, pat in patterns.items():
#             m = pat.search(line)
#             if m:
#                 val = float(m.group(1))
#                 # Normalise: if ≤ 1.0 assume fraction → multiply by 100
#                 # By updating unconditionally, we ensure we grab the final parsed value
#                 metrics[key] = round(val * 100 if val <= 1.0 else val, 1)
                
#     return metrics


# # ===== DESCRIPTION =====
# class DescriptionRequest(BaseModel):
#     formula: str
#     sys_name: str
#     sg_name: str

# @app.post("/generate_description")
# async def generate_description(req: DescriptionRequest):
#     if not client:
#         return {"error": "Description unavailable (LLM client not configured)."}
#     crystal_context     = req.sys_name if req.sys_name and req.sys_name != "-" else "an unknown crystal system"
#     space_group_context = f"(Space Group: {req.sg_name})" if req.sg_name and req.sg_name != "-" else ""
#     try:
#         prompt = f"""
#         You are a materials scientist. Analyze the hypothetical material {req.formula} with {crystal_context} {space_group_context}.
#         Task: Write a scientifically accurate description in exactly 3 short sentences.
#         Focus on: 1. Likely chemical family. 2. Potential applications. 3. Structural stability.
#         Constraints: Do NOT use introductory phrases. Be highly concise and direct.
#         """
#         completion = client.chat.completions.create(
#             model="llama-3.1-8b-instant",
#             messages=[{"role": "user", "content": prompt}]
#         )
#         return {"description": completion.choices[0].message.content.strip()}
#     except Exception as e:
#         print(f"LLM Error: {e}")
#         return {"error": "Could not generate description due to an API error."}

# def normalize_chemical_system(chem_sys: str) -> str:
#     if not chem_sys: return chem_sys
#     return '-'.join(part.capitalize() for part in chem_sys.split('-') if part)


# # ===== ROUTES =====
# @app.get("/")
# def root(): return {"message": "MatterGen backend running"}

# # --- Auth Endpoints ---
# @app.post("/auth/register")
# async def register(req: UserRegister):
#     users = load_users()
#     if any(u["email"] == req.email for u in users.values()):
#         raise HTTPException(status_code=400, detail="Email already registered")
    
#     user_id = str(uuid.uuid4())
#     token = f"tok_{uuid.uuid4().hex}"
#     new_user = {
#         "id": user_id,
#         "name": req.name,
#         "email": req.email,
#         "password": req.password, # In a real app, hash this!
#         "token": token,
#         "bio": "",
#         "institution": "",
#         "created_at": datetime.now().isoformat(),
#         "history": []
#     }
#     users[user_id] = new_user
#     save_users(users)
    
#     return {
#         "token": token,
#         "user": {k: v for k, v in new_user.items() if k != "password"}
#     }

# @app.post("/auth/login")
# async def login(req: UserLogin):
#     users = load_users()
#     for user_id, user_data in users.items():
#         if user_data["email"] == req.email and user_data["password"] == req.password:
#             token = f"tok_{uuid.uuid4().hex}"
#             user_data["token"] = token
#             save_users(users)
#             return {
#                 "token": token,
#                 "user": {k: v for k, v in user_data.items() if k != "password"}
#             }
#     raise HTTPException(status_code=401, detail="Invalid email or password")

# @app.get("/auth/me")
# async def get_me(user: dict = Depends(get_current_user)):
#     return {k: v for k, v in user.items() if k != "password"}

# @app.patch("/auth/me")
# async def update_me(req: UserUpdate, user: dict = Depends(get_current_user)):
#     users = load_users()
#     current_user = users[user["id"]]
#     if req.name is not None: current_user["name"] = req.name
#     if req.bio is not None: current_user["bio"] = req.bio
#     if req.institution is not None: current_user["institution"] = req.institution
#     save_users(users)
#     return {k: v for k, v in current_user.items() if k != "password"}

# @app.get("/auth/history")
# async def get_history(user: dict = Depends(get_current_user)):
#     return {"history": user.get("history", [])}

# @app.post("/auth/logout")
# async def logout(user: dict = Depends(get_current_user)):
#     users = load_users()
#     users[user["id"]]["token"] = None
#     save_users(users)
#     return {"message": "Logged out"}

# @app.get("/logs/{job_id}")
# def get_logs(job_id: str): return {"logs": logs_output}

# @app.get("/status/{job_id}")
# def status(job_id: str): return {"running": job_running, "progress": progress_percent, "error": job_error}


# # ===== GENERATE =====
# @app.post("/generate")
# def generate(params: GenerateParams = None, user: dict = Depends(get_current_user)):
#     if params is None:
#         params = GenerateParams()

#     global job_running, current_extract_dir, current_job_out_dir
#     if job_running: return {"status": "already_running"}

#     folder_name = MODEL_FOLDER_MAP.get(params.model_name, params.model_name)
#     date_str    = datetime.now().strftime("%d-%m-%Y")
#     time_str    = datetime.now().strftime("%H-%M-%S")
#     job_out_dir = OUTPUT_DIR / folder_name / date_str / time_str
#     job_out_dir.mkdir(parents=True, exist_ok=True)

#     relative_out = str(job_out_dir.relative_to(MATTERGEN_ROOT))

#     current_extract_dir = job_out_dir / "extracted"
#     current_job_out_dir = job_out_dir

#     conditions = {}
#     if params.chemical_system:
#         conditions["chemical_system"] = normalize_chemical_system(params.chemical_system)
#     if params.space_group:                   conditions["space_group"]              = params.space_group
#     if params.dft_mag_density is not None:   conditions["dft_mag_density"]          = params.dft_mag_density
#     if params.band_gap is not None:          conditions["dft_band_gap"]             = params.band_gap
#     if params.bulk_modulus is not None:      conditions["ml_bulk_modulus"]          = params.bulk_modulus
#     if params.hhi_score is not None:         conditions["hhi_score"]                = params.hhi_score
#     if params.energy_above_hull is not None: conditions["energy_above_hull"]        = params.energy_above_hull
#     if params.formation_energy_per_atom is not None:
#         conditions["formation_energy_per_atom"] = params.formation_energy_per_atom
#     if params.specific_capacity_mAh_g is not None:
#         conditions["specific_capacity_mAh_g"] = params.specific_capacity_mAh_g

#     cmd = [
#         "python", "-m", "mattergen.scripts.generate", relative_out,
#         "--pretrained_name", params.model_name,
#         "--batch_size",      str(params.batch_size),
#         "--diffusion_guidance_factor", str(params.guidance_factor)
#     ]
#     if conditions:
#         cond_str = json.dumps(conditions).replace('"', "'")
#         cmd.extend(["--properties_to_condition_on", cond_str])

#     def run_mattergen(execution_cmd, out_dir: Path, user_id: str, job_info: dict):
#         global job_running, progress_percent, logs_output
#         job_running      = True
#         progress_percent = 0
#         logs_output      = []
#         job_error        = None
#         try:
#             start_msg = f"Executing: {' '.join(execution_cmd)}"
#             print(start_msg)
#             logs_output.append(start_msg)

#             proc = subprocess.Popen(
#                 execution_cmd, cwd=str(MATTERGEN_ROOT),
#                 stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True
#             )
#             for line in proc.stdout:
#                 line = line.rstrip()
#                 if line:
#                     print(line)
#                     logs_output.append(line)
#                 match = re.search(r"(\d+)%", line)
#                 if match: progress_percent = int(match.group(1))
#             proc.wait()
#             if proc.returncode != 0:
#                 job_error = f"Generation process failed with return code {proc.returncode}"
            
#             # Record to user history
#             if proc.returncode == 0:
#                 users = load_users()
#                 if user_id in users:
#                     users[user_id]["history"].insert(0, job_info)
#                     save_users(users)
            
#             logs_output.append("✅ Generation complete.")
#         except Exception as e:
#             err_msg = f"Gen Error: {e}"
#             print(err_msg)
#             logs_output.append(f"ERROR: {err_msg}")
#             job_error = err_msg
#         finally:
#             progress_percent = 100
#             job_running      = False

#     job_info = {
#         "job_id": time_str,
#         "model_name": params.model_name,
#         "model_label": folder_name,
#         "params": params.dict(exclude_none=True),
#         "created_at": datetime.now().isoformat(),
#         "materials": [] # This would be populated after extraction if needed
#     }

#     thread = threading.Thread(target=run_mattergen, args=(cmd, job_out_dir, user["id"], job_info), daemon=True)
#     thread.start()

#     return {"status": "started", "command_executed": " ".join(cmd), "output_path": str(job_out_dir), "job_id": time_str}


# # ===== MATERIALS =====
# @app.get("/materials/{job_id}")
# def materials(job_id: str, user: dict = Depends(get_current_user)):
#     global current_extract_dir
#     # 'current' is an alias for the most recent job
#     if job_id != "current" and current_job_out_dir and job_id != current_job_out_dir.name:
#         # If we wanted to support historical jobs, we'd lookup by job_id here.
#         # For now, we mainly support the active/last job.
#         pass
#     if current_extract_dir is None:
#         return {"materials": []}

#     extract_dir = current_extract_dir
#     zip_path = extract_dir.parent / "generated_crystals_cif.zip"

#     if zip_path.exists():
#         if extract_dir.exists():
#             shutil.rmtree(extract_dir)
#         extract_dir.mkdir(parents=True, exist_ok=True)
#         import zipfile
#         try:
#             with zipfile.ZipFile(zip_path, 'r') as z:
#                 z.extractall(extract_dir)
#                 print(f"Extracted {len(z.namelist())} files to {extract_dir}")
#         except Exception as e:
#             print(f"ZIP extraction error: {e}")

#     if extract_dir.exists() and not list(extract_dir.glob("*.cif")):
#         for subdir in extract_dir.iterdir():
#             if subdir.is_dir():
#                 for cif in subdir.glob("*.cif"):
#                     shutil.copy(cif, extract_dir / cif.name)

#     if not extract_dir.exists():
#         return {"materials": []}

#     files = sorted(list(extract_dir.glob("*.cif")))
#     materials_list = []

#     for file in files:
#         mat_data = {
#             "name": file.stem, "path": str(file),
#             "formula": "Error", "crystal_system": "-", "space_group_symbol": "-"
#         }
#         try:
#             struct = Structure.from_file(file)
#             comp   = struct.composition
#             lat    = struct.lattice
#             sys_name, sg_name = identify_crystal_system(lat.a, lat.b, lat.c, lat.alpha, lat.beta, lat.gamma)
#             fracts = [f"{e}: {amt/comp.num_atoms:.2f}" for e, amt in comp.get_el_amt_dict().items()]
#             mat_data.update({
#                 "formula":                  comp.reduced_formula,
#                 "reduced_formula":          comp.reduced_formula,
#                 "number_of_elements":       len(comp.elements),
#                 "crystal_system":           sys_name,
#                 "space_group_symbol":       sg_name,
#                 "elemental_fraction_vector": ", ".join(fracts),
#                 "average_electronegativity": comp.average_electroneg if not math.isnan(comp.average_electroneg) else 0.0,
#                 "valence_electron_count":   int(comp.total_electrons)
#             })
#         except:
#             try:
#                 with open(file, 'r') as f: content = f.read()
#                 a, b, c, al, be, ga = parse_manual_lattice(content)
#                 sys_name, sg_name   = identify_crystal_system(a, b, c, al, be, ga)
#                 match = re.search(r"_chemical_formula_sum\s+[\"']?([A-Za-z0-9\s]+)[\"']?", content)
#                 form  = match.group(1) if match else "Unknown"
#                 mat_data.update({"formula": form, "crystal_system": sys_name, "space_group_symbol": sg_name})
#             except: pass
#         materials_list.append(mat_data)

#     return {"materials": materials_list}


# # ===== MATERIAL DETAIL =====
# @app.get("/material/{job_id}/{name}/download_cif")
# def download_cif(job_id: str, name: str, user: dict = Depends(get_current_user)):
#     from fastapi import HTTPException
#     global current_extract_dir
#     if current_extract_dir is None:
#         raise HTTPException(status_code=404, detail="No active job")
#     target_file = current_extract_dir / f"{name}.cif"
#     if not target_file.exists():
#         raise HTTPException(status_code=404, detail="CIF file not found")
#     return FileResponse(path=str(target_file), media_type="chemical/x-cif", filename=f"{name}.cif")


# @app.get("/material/{job_id}/{name}")
# def material_details(job_id: str, name: str, user: dict = Depends(get_current_user)):
#     global current_extract_dir
#     if current_extract_dir is None:
#         return {"error": "No active job"}
#     target_file = current_extract_dir / f"{name}.cif"
#     if not target_file.exists():
#         return {"error": "Not found"}

#     a = b = c = 0.0
#     alpha = beta = gamma = 90.0
#     volume = density = 0.0
#     formula = name
#     chemical_system = "-"
#     elements_list   = []
#     atomic_positions = []
#     avg_bond_length  = 0.0
#     nearest_neighbors_str = "N/A"
#     coordination_str      = "N/A"

#     dft_properties = {
#         "total_energy": "N/A", "formation_energy": "N/A",
#         "max_force": "N/A",    "max_stress": "N/A",
#         "stability_label": "N/A", "is_stable": None
#     }

#     try:
#         dft_script    = Path("/home/cpad/mattergen/DFT/dft.py")
#         chgnet_python = Path("/home/cpad/chgnet_env/bin/python")
#         if dft_script.exists() and chgnet_python.exists():
#             proc = subprocess.run(
#                 [str(chgnet_python), str(dft_script), str(target_file)],
#                 capture_output=True, text=True, timeout=120
#             )
#             output = proc.stdout + proc.stderr
#             def extract_float(pattern, text):
#                 m = re.search(pattern, text)
#                 return float(m.group(1)) if m else None
#             total_e    = extract_float(r"Total energy:\s+([-\d.]+)\s+eV/atom", output)
#             form_e     = extract_float(r"Formation energy:\s+([-\d.]+)\s+eV/atom", output)
#             max_force  = extract_float(r"Max force:\s+([\d.]+)\s+eV/Å", output)
#             max_stress = extract_float(r"Max stress:\s+([\d.]+)\s+GPa", output)
#             stab_m     = re.search(r"Stability:\s+(.+)", output)
#             if total_e is not None:
#                 dft_properties = {
#                     "total_energy":     f"{total_e:.4f} eV/atom",
#                     "formation_energy": f"{form_e:.4f} eV/atom" if form_e is not None else "N/A",
#                     "max_force":        f"{max_force:.6f} eV/Å"  if max_force is not None else "N/A",
#                     "max_stress":       f"{max_stress:.4f} GPa"  if max_stress is not None else "N/A",
#                     "stability_label":  stab_m.group(1).strip() if stab_m else "N/A",
#                     "is_stable":        form_e < 0 if form_e is not None else None
#                 }
#     except subprocess.TimeoutExpired:
#         dft_properties["stability_label"] = "Timed out"
#     except Exception as e:
#         print(f"CHGNet subprocess error: {e}")

#     try:
#         with open(target_file, "r") as f: cif_text = f.read()
#         def get_val(key):
#             match = re.search(key + r"\s+([\d\.]+)", cif_text)
#             return float(match.group(1)) if match else 0.0
#         a, b, c = get_val("_cell_length_a"), get_val("_cell_length_b"), get_val("_cell_length_c")
#         alpha = get_val("_cell_angle_alpha") or 90.0
#         beta  = get_val("_cell_angle_beta")  or 90.0
#         gamma = get_val("_cell_angle_gamma") or 90.0
#         form_match = re.search(r"_chemical_formula_sum\s+['\"]?([^'\"]+)['\"]?", cif_text)
#         if form_match:
#             formula = form_match.group(1).strip()
#             elements_list   = list(set(re.findall(r"([A-Z][a-z]?)", formula)))
#             chemical_system = "-".join(sorted(elements_list))
#         block_match = re.search(r"_atom_site_occupancy\s*\n(.*)", cif_text, re.DOTALL)
#         if block_match:
#             for line in block_match.group(1).strip().split('\n'):
#                 parts = line.split()
#                 if len(parts) >= 7 and re.match(r"^[A-Z][a-z]?$", parts[0]):
#                     atomic_positions.append({
#                         "element": parts[0],
#                         "x": round(float(parts[3]), 4),
#                         "y": round(float(parts[4]), 4),
#                         "z": round(float(parts[5]), 4)
#                     })
#                 else: break
#     except Exception as e:
#         print(f"Manual parsing error: {e}")

#     try:
#         from pymatgen.io.cif import CifParser
#         parser = CifParser(target_file, occupancy_tolerance=10.0)
#         struct = parser.get_structures(primitive=False)[0]
#         comp   = struct.composition
#         lat    = struct.lattice
#         a, b, c = lat.a, lat.b, lat.c
#         alpha, beta, gamma = lat.alpha, lat.beta, lat.gamma
#         volume  = round(struct.volume, 2)
#         density = round(struct.density, 3)
#         formula = comp.reduced_formula
#         chemical_system = comp.chemical_system
#         elements_list   = [str(e) for e in comp.elements]
#         atomic_positions = []
#         for site in struct:
#             atomic_positions.append({
#                 "element": site.species_string,
#                 "x": round(site.frac_coords[0], 4),
#                 "y": round(site.frac_coords[1], 4),
#                 "z": round(site.frac_coords[2], 4)
#             })
#         bond_dists, coord_counts = [], {}
#         for site in struct:
#             neighbors = struct.get_neighbors(site, r=3.0)
#             if neighbors:
#                 min_d  = min(nn.nn_distance for nn in neighbors)
#                 bonded = [nn for nn in neighbors if nn.nn_distance <= min_d * 1.2]
#                 el = site.species_string
#                 coord_counts.setdefault(el, []).append(len(bonded))
#                 bond_dists.extend(nn.nn_distance for nn in bonded)
#         if bond_dists: avg_bond_length = round(sum(bond_dists) / len(bond_dists), 3)
#         coord_summaries, nn_summaries = [], []
#         for el, counts in coord_counts.items():
#             avg_c = round(sum(counts) / len(counts), 1)
#             coord_summaries.append(f"{el}: {avg_c}")
#             nn_summaries.append(f"{el}: ~{int(round(avg_c))} atoms")
#         if coord_summaries: coordination_str      = ", ".join(coord_summaries)
#         if nn_summaries:    nearest_neighbors_str = ", ".join(nn_summaries)
#     except Exception as e:
#         print(f"Pymatgen parsing error: {e}")

#     sys_name, sg_name = identify_crystal_system(a, b, c, alpha, beta, gamma)

#     lattice_obj = {
#         "a": round(a, 3) if a else 0, "b": round(b, 3) if b else 0, "c": round(c, 3) if c else 0,
#         "alpha": round(alpha, 1) if alpha else 0, "beta": round(beta, 1) if beta else 0,
#         "gamma": round(gamma, 1) if gamma else 0,
#         "angles":  f"{round(alpha,1)}°, {round(beta,1)}°, {round(gamma,1)}°",
#         "volume":  volume  if volume  > 0 else "N/A",
#         "density": density if density > 0 else "N/A",
#         "Z": 1
#     }

#     return {
#         "name": name, "formula": formula,
#         "crystal_system": sys_name, "space_group": sg_name,
#         "lattice": lattice_obj,
#         "section_lattice":   lattice_obj,
#         "section_symmetry":  {"crystal_system": sys_name, "space_group": sg_name, "point_group": "-"},
#         "section_chemistry": {"chemical_system": chemical_system, "formula_pretty": formula, "elements": elements_list},
#         "section_geometry":  {
#             "avg_bond_length":   f"{avg_bond_length} Å" if avg_bond_length > 0 else "N/A",
#             "nearest_neighbors": nearest_neighbors_str,
#             "coordination":      coordination_str
#         },
#         "section_descriptors": {"packing_fraction": 0, "structural_complexity": 0},
#         "section_dft":      dft_properties,
#         "atomic_positions": atomic_positions
#     }


# # ===== EVALUATE =====
# @app.get("/evaluate/status")
# def evaluate_status():
#     return {
#         "running":  eval_running,
#         "progress": eval_progress,
#         "error":    eval_error,
#         "metrics":  eval_metrics,   # stability/uniqueness/novelty/validity as 0-100%
#     }

# @app.get("/evaluate/logs")
# def get_evaluate_logs():
#     return {"logs": eval_logs}

# @app.post("/evaluate")
# def evaluate():
#     global eval_running, eval_progress, eval_logs, eval_error, eval_metrics, current_job_out_dir

#     if eval_running:
#         return {"status": "already_running"}
#     if current_job_out_dir is None:
#         return {"status": "error", "detail": "No generation job has been run yet."}
#     if not EVALUATE_SCRIPT.exists():
#         return {"status": "error", "detail": f"evaluate.py not found at {EVALUATE_SCRIPT}"}

#     cmd = ["python", str(EVALUATE_SCRIPT), str(current_job_out_dir)]

#     def run_evaluate(execution_cmd: list):
#         global eval_running, eval_progress, eval_logs, eval_error, eval_metrics
#         eval_running  = True
#         eval_progress = 0
#         eval_logs     = []
#         eval_error    = None
#         eval_metrics  = None

#         try:
#             start_msg = f"Executing: {' '.join(execution_cmd)}"
#             print(start_msg)
#             eval_logs.append(start_msg)

#             proc = subprocess.Popen(
#                 execution_cmd,
#                 cwd=str(MATTERGEN_ROOT),
#                 stdout=subprocess.PIPE,
#                 stderr=subprocess.STDOUT,
#                 text=True
#             )
#             for line in proc.stdout:
#                 line = line.rstrip()
#                 if line:
#                     print(line)
#                     eval_logs.append(line)
#                 match = re.search(r"(\d+)%", line)
#                 if match:
#                     eval_progress = int(match.group(1))

#             proc.wait()

#             if proc.returncode != 0:
#                 eval_error = f"evaluate.py exited with code {proc.returncode}"
#                 eval_logs.append(f"ERROR: {eval_error}")
#             else:
#                 eval_logs.append("✅ Evaluation complete.")
#                 eval_progress = 100
#                 eval_metrics  = parse_sunv_metrics(eval_logs)

#         except Exception as e:
#             eval_error = str(e)
#             eval_logs.append(f"ERROR: {e}")
#             print(f"Evaluate error: {e}")
#         finally:
#             eval_running  = False
#             eval_progress = 100

#     thread = threading.Thread(target=run_evaluate, args=(cmd,), daemon=True)
#     thread.start()

#     return {
#         "status": "started",
#         "command_executed": " ".join(cmd),
#         "output_path": str(current_job_out_dir)
#     }


# @app.get("/material_cif/{job_id}/{name}")
# def material_cif(job_id: str, name: str, user: dict = Depends(get_current_user)):
#     global current_extract_dir
#     if current_extract_dir is None:
#         return {"error": "No active job"}
#     target_file = current_extract_dir / f"{name}.cif"
#     if target_file.exists():
#         with open(target_file, "r") as f: return {"cif": f.read()}
#     return {"error": "Not found"}
from fastapi import FastAPI, Header, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
from pathlib import Path
import subprocess
import shutil
import threading
import re
import math
import json
import numpy as np
import uuid
import time
from groq import Groq
from dotenv import load_dotenv
import os
from datetime import datetime
from fastapi.responses import FileResponse

from pymatgen.core import Structure, Composition

import database

# Initialize database
database.init_db()
database.migrate_from_json("users.json")

class UserRegister(BaseModel):
    name: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None
    institution: Optional[str] = None

class User(BaseModel):
    id: str
    name: str
    email: str
    bio: Optional[str] = ""
    institution: Optional[str] = ""
    created_at: str
    history: List[dict] = []

def get_current_user(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid token")
    token = authorization.split(" ")[1]
    
    user = database.get_user_by_token(token)
    if user:
        return user
    raise HTTPException(status_code=401, detail="Invalid token")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===== CONFIG =====
MATTERGEN_ROOT   = Path("/home/cpad/mattergen")
MATTERGEN_PYTHON = str(MATTERGEN_ROOT / "mattergen_env" / "bin" / "python")
OUTPUT_DIR       = MATTERGEN_ROOT / "outputs"
EVALUATE_SCRIPT  = MATTERGEN_ROOT / "mattergen" / "scripts" / "evaluate.py"

load_dotenv()
client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

# ===== MODEL FOLDER NAME MAP =====
MODEL_FOLDER_MAP = {
    "mattergen_base":                           "Base Model",
    "chemical_system":                          "Chemical System",
    "space_group":                              "Space Group",
    "dft_mag_density":                          "Magnetic Density (DFT)",
    "dft_band_gap":                             "Band Gap (DFT)",
    "ml_bulk_modulus":                          "Bulk Modulus (ML)",
    "dft_mag_density_hhi_score":                "Magnetic Density & HHI",
    "chemical_system_energy_above_hull":        "Chemical System & Energy",
    "battery_e_above_hull_bg_fe_per_atom":      "Energy Above Hull & Band Gap & Formation Energy",
    "chemicalsystem_bg_eah_feperatom":          "Chemical System & Band Gap & Energy Above Hull & Formation Energy",
    "chemsys_bg_eah_feperatom_specificcapacity": "Chemical System & Band Gap & Energy Above Hull & Formation Energy & Specific Capacity",
}

# ===== PER-JOB STATE (keyed by job_id) =====
# Each entry: { running, progress, logs, error, extract_dir, out_dir }
jobs: dict = {}

# ===== EVALUATE GLOBAL STATE =====
eval_running  = False
eval_progress = 0
eval_logs: list = []
eval_error: Optional[str] = None
eval_metrics: Optional[dict] = None   # parsed S.U.N.V metrics


# ===== REQUEST SCHEMA =====
class GenerateParams(BaseModel):
    model_name: str = "mattergen_base"
    batch_size: int = 4                   # lower = faster per job
    guidance_factor: float = 2.0
    num_diffusion_steps: int = 100        # was 1000; 100-200 is 5-10x faster with similar quality
    chemical_system: Optional[str] = None
    space_group: Optional[int] = None
    dft_mag_density: Optional[float] = None
    band_gap: Optional[float] = None
    bulk_modulus: Optional[float] = None
    hhi_score: Optional[float] = None
    energy_above_hull: Optional[float] = None
    formation_energy_per_atom: Optional[float] = None
    specific_capacity_mAh_g: Optional[float] = None


# ===== GEOMETRY CLASSIFIER =====
def identify_crystal_system(a, b, c, alpha, beta, gamma):
    len_tol = 0.5
    ang_tol = 3.0
    is_90  = lambda x: abs(x - 90)  < ang_tol
    is_120 = lambda x: abs(x - 120) < ang_tol
    all_90 = is_90(alpha) and is_90(beta) and is_90(gamma)
    a_eq_b = abs(a - b) < len_tol
    b_eq_c = abs(b - c) < len_tol
    a_eq_c = abs(a - c) < len_tol
    if all_90 and a_eq_b and b_eq_c:               return "Cubic",        "Pm-3m*"
    if all_90 and (a_eq_b or b_eq_c or a_eq_c):    return "Tetragonal",   "P4/mmm*"
    if a_eq_b and is_90(alpha) and is_90(beta) and is_120(gamma):
                                                    return "Hexagonal",    "P6/mmm*"
    if all_90:                                      return "Orthorhombic", "Pmmm*"
    angles_90 = sum([is_90(alpha), is_90(beta), is_90(gamma)])
    if angles_90 >= 2:                              return "Monoclinic",   "P2/m*"
    return "Triclinic", "P1"

def parse_manual_lattice(cif_text):
    def get_val(key):
        match = re.search(key + r"\s+([\d\.]+)", cif_text)
        return float(match.group(1)) if match else 0.0
    a     = get_val("_cell_length_a")
    b     = get_val("_cell_length_b")
    c     = get_val("_cell_length_c")
    alpha = get_val("_cell_angle_alpha") or 90.0
    beta  = get_val("_cell_angle_beta")  or 90.0
    gamma = get_val("_cell_angle_gamma") or 90.0
    return a, b, c, alpha, beta, gamma


def _get_cif_content(extract_dir: Optional[Path], name: str) -> Optional[str]:
    """Search for a CIF file by material name in the given directory.
    Handles exact name (Name.cif) and indexed names (Name_0.cif, Name_1.cif, etc.)"""
    if extract_dir is None or not extract_dir.exists():
        return None
    # Try exact name first
    exact = extract_dir / f"{name}.cif"
    if exact.exists():
        return exact.read_text()
    # Try wildcard (indexed filenames like Name_0.cif)
    for path in extract_dir.glob(f"{name}*.cif"):
        return path.read_text()
    return None


# ===== SUNV METRIC PARSER =====
def parse_sunv_metrics(log_lines: list) -> dict:
    metrics = {"stability": None, "uniqueness": None, "novelty": None, "validity": None}
    patterns = {
        "validity":   re.compile(r"(?:avg_structure_validity|validity)[\"']?\s*[:\=]\s*([\d.]+)\s*%?", re.IGNORECASE),
        "novelty":    re.compile(r"(?:frac_novel_structures|novelty)[\"']?\s*[:\=]\s*([\d.]+)\s*%?", re.IGNORECASE),
        "uniqueness": re.compile(r"(?:frac_unique_structures|uniqueness)[\"']?\s*[:\=]\s*([\d.]+)\s*%?", re.IGNORECASE),
        "stability":  re.compile(r"(?:frac_stable_structures|stability)[\"']?\s*[:\=]\s*([\d.]+)\s*%?",  re.IGNORECASE),
    }
    for line in log_lines:
        for key, pat in patterns.items():
            m = pat.search(line)
            if m:
                val = float(m.group(1))
                metrics[key] = round(val * 100 if val <= 1.0 else val, 1)
    return metrics


# ===== DESCRIPTION =====
class DescriptionRequest(BaseModel):
    formula: str
    sys_name: str
    sg_name: str

@app.post("/generate_description")
async def generate_description(req: DescriptionRequest):
    if not client:
        return {"error": "Description unavailable (LLM client not configured)."}
    crystal_context     = req.sys_name if req.sys_name and req.sys_name != "-" else "an unknown crystal system"
    space_group_context = f"(Space Group: {req.sg_name})" if req.sg_name and req.sg_name != "-" else ""
    try:
        prompt = f"""
        You are a materials scientist. Analyze the hypothetical material {req.formula} with {crystal_context} {space_group_context}.
        Task: Write a scientifically accurate description in exactly 3 short sentences.
        Focus on: 1. Likely chemical family. 2. Potential applications. 3. Structural stability.
        Constraints: Do NOT use introductory phrases. Be highly concise and direct.
        """
        completion = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[{"role": "user", "content": prompt}]
        )
        return {"description": completion.choices[0].message.content.strip()}
    except Exception as e:
        print(f"LLM Error: {e}")
        return {"error": "Could not generate description due to an API error."}

def normalize_chemical_system(chem_sys: str) -> str:
    if not chem_sys: return chem_sys
    return '-'.join(part.capitalize() for part in chem_sys.split('-') if part)


# ===== ROUTES =====
@app.get("/")
def root(): return {"message": "MatterGen backend running"}

# --- Auth Endpoints ---
@app.post("/auth/register")
async def register(req: UserRegister):
    if database.get_user_by_email(req.email):
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = str(uuid.uuid4())
    token = f"tok_{uuid.uuid4().hex}"
    database.create_user(user_id, req.email, req.password, req.name, "")
    database.update_user_token(user_id, token)
    
    user = database.get_user_by_id(user_id)
    return {
        "token": token,
        "user": {k: v for k, v in user.items() if k != "password"}
    }

@app.post("/auth/login")
async def login(req: UserLogin):
    user = database.get_user_by_email(req.email)
    if user and user["password"] == req.password:
        token = f"tok_{uuid.uuid4().hex}"
        database.update_user_token(user["id"], token)
        user["token"] = token
        return {
            "token": token,
            "user": {k: v for k, v in user.items() if k != "password"}
        }
    raise HTTPException(status_code=401, detail="Invalid email or password")

@app.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return {k: v for k, v in user.items() if k != "password"}

@app.patch("/auth/me")
async def update_me(req: UserUpdate, user: dict = Depends(get_current_user)):
    database.update_user_profile(user["id"], name=req.name, institution=req.institution)
    updated = database.get_user_by_id(user["id"])
    return {k: v for k, v in updated.items() if k != "password"}

@app.get("/auth/history")
async def get_history(user: dict = Depends(get_current_user)):
    history = database.get_user_history(user["id"])
    return {"history": history}

@app.post("/auth/logout")
async def logout(user: dict = Depends(get_current_user)):
    database.update_user_token(user["id"], None)
    return {"message": "Logged out"}

@app.get("/logs/{job_id}")
def get_logs(job_id: str):
    job = jobs.get(job_id, {})
    return {"logs": job.get("logs", [])}

@app.get("/status/{job_id}")
def status(job_id: str):
    job = jobs.get(job_id, {})
    return {
        "running":  job.get("running", False),
        "progress": job.get("progress", 0),
        "error":    job.get("error", None),
        "time_taken": job.get("time_taken", None)
    }

# ===== GENERATE =====
@app.post("/generate")
def generate(params: GenerateParams = None, authorization: Optional[str] = Header(None)):
    # Resolve optional user — guests can still generate, but history won't be saved
    user = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
        user = database.get_user_by_token(token)

    if params is None:
        params = GenerateParams()

    folder_name = MODEL_FOLDER_MAP.get(params.model_name, params.model_name).replace(" ", "_")
    date_str    = datetime.now().strftime("%d-%m-%Y")
    time_str    = datetime.now().strftime("%H-%M-%S")
    # Use user prefix if available, otherwise a random UUID prefix (guest)
    uid_prefix  = user["id"][:8] if user else uuid.uuid4().hex[:8]
    job_id      = f"{uid_prefix}_{time_str}"
    job_out_dir = OUTPUT_DIR / folder_name / date_str / job_id
    job_out_dir.mkdir(parents=True, exist_ok=True)

    relative_out = str(job_out_dir.relative_to(MATTERGEN_ROOT))
    extract_dir  = job_out_dir / "extracted"

    # Initialize per-job state
    jobs[job_id] = {
        "running":     False,
        "progress":    0,
        "logs":        [],
        "error":       None,
        "extract_dir": extract_dir,
        "out_dir":     job_out_dir,
    }

    conditions = {}
    if params.chemical_system:
        conditions["chemical_system"] = normalize_chemical_system(params.chemical_system)
    if params.space_group:                   conditions["space_group"]              = params.space_group
    if params.dft_mag_density is not None:   conditions["dft_mag_density"]          = params.dft_mag_density
    if params.band_gap is not None:          conditions["dft_band_gap"]             = params.band_gap
    if params.bulk_modulus is not None:      conditions["ml_bulk_modulus"]          = params.bulk_modulus
    if params.hhi_score is not None:         conditions["hhi_score"]                = params.hhi_score
    if params.energy_above_hull is not None: conditions["energy_above_hull"]        = params.energy_above_hull
    if params.formation_energy_per_atom is not None:
        conditions["formation_energy_per_atom"] = params.formation_energy_per_atom
    if params.specific_capacity_mAh_g is not None:
        conditions["specific_capacity_mAh_g"] = params.specific_capacity_mAh_g

    cmd = [
        MATTERGEN_PYTHON, str(Path(__file__).parent / "run_generate.py"), relative_out,
        "--pretrained_name", params.model_name,
        "--batch_size",      str(params.batch_size),
        "--diffusion_guidance_factor", str(params.guidance_factor),
        "--record_trajectories", "False",   # skip saving trajectories = faster I/O
    ]
    if conditions:
        cond_str = json.dumps(conditions).replace('"', "'")
        cmd.extend(["--properties_to_condition_on", cond_str])

    def run_mattergen(execution_cmd, out_dir: Path, user_id: str, jid: str, job_info: dict):
        jobs[jid]["running"]  = True
        jobs[jid]["progress"] = 0
        jobs[jid]["logs"]     = []
        jobs[jid]["error"]    = None
        start_time = time.time()
        try:
            start_msg = f"Executing: {' '.join(execution_cmd)}"
            print(start_msg)
            jobs[jid]["logs"].append(start_msg)

            proc = subprocess.Popen(
                execution_cmd, cwd=str(MATTERGEN_ROOT),
                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True
            )
            for line in proc.stdout:
                line = line.rstrip()
                if line:
                    print(line)
                    jobs[jid]["logs"].append(line)
                match = re.search(r"(\d+)%", line)
                if match:
                    jobs[jid]["progress"] = int(match.group(1))
            proc.wait()
            if proc.returncode != 0:
                jobs[jid]["error"] = f"Generation process failed with return code {proc.returncode}"

            # Record to user history — only if user is signed in
            if proc.returncode == 0 and user_id:
                database.save_job(job_info["job_id"], user_id, job_info["model_name"], job_info["model_label"], job_info["params"])

                # Extract and parse materials to DB immediately
                mats = _get_materials_list(out_dir / "extracted")
                for mat in mats:
                    cif_text = _get_cif_content(out_dir / "extracted", mat["name"])
                    mat["cif_data"] = cif_text or ""
                    database.save_material(job_info["job_id"], mat)

            jobs[jid]["logs"].append("\u2705 Generation complete.")
            jobs[jid]["time_taken"] = time.time() - start_time
        except Exception as e:
            err_msg = f"Gen Error: {e}"
            print(err_msg)
            jobs[jid]["logs"].append(f"ERROR: {err_msg}")
            jobs[jid]["error"] = err_msg
        finally:
            jobs[jid]["progress"] = 100
            jobs[jid]["running"]  = False

    job_info = {
        "job_id": job_id,
        "model_name": params.model_name,
        "model_label": folder_name,
        "params": params.dict(exclude_none=True),
        "created_at": datetime.now().isoformat(),
        "materials": []
    }

    thread = threading.Thread(target=run_mattergen, args=(cmd, job_out_dir, user["id"] if user else None, job_id, job_info), daemon=True)
    thread.start()

    return {"status": "started", "command_executed": " ".join(cmd), "output_path": str(job_out_dir), "job_id": job_id}


# ===== MATERIALS =====
def _get_materials_list(extract_dir: Path):
    if not extract_dir:
        return []

    zip_path = extract_dir.parent / "generated_crystals_cif.zip"
    if zip_path.exists():
        if extract_dir.exists():
            shutil.rmtree(extract_dir)
        extract_dir.mkdir(parents=True, exist_ok=True)
        import zipfile
        try:
            with zipfile.ZipFile(zip_path, 'r') as z:
                z.extractall(extract_dir)
        except Exception as e:
            print(f"ZIP extraction error: {e}")

    if extract_dir.exists() and not list(extract_dir.glob("*.cif")):
        for subdir in extract_dir.iterdir():
            if subdir.is_dir():
                for cif in subdir.glob("*.cif"):
                    shutil.copy(cif, extract_dir / cif.name)

    files = sorted(list(extract_dir.glob("*.cif")))
    materials_list = []

    for file in files:
        mat_data = {
            "name": file.stem, "path": str(file),
            "formula": "Error", "crystal_system": "-", "space_group_symbol": "-"
        }
        try:
            struct = Structure.from_file(file)
            comp   = struct.composition
            lat    = struct.lattice
            sys_name, sg_name = identify_crystal_system(lat.a, lat.b, lat.c, lat.alpha, lat.beta, lat.gamma)
            el_dict = comp.get_el_amt_dict()
            fracts = {e: amt/comp.num_atoms for e, amt in el_dict.items()}
            mat_data.update({
                "formula":                  comp.reduced_formula,
                "reduced_formula":          comp.reduced_formula,
                "number_of_elements":       len(comp.elements),
                "crystal_system":           sys_name,
                "space_group_symbol":       sg_name,
                "elemental_fraction_vector": fracts,
                "avg_electronegativity": comp.average_electroneg if not math.isnan(comp.average_electroneg) else 0.0,
                "valence_electrons":   int(comp.total_electrons)
            })
        except:
            try:
                with open(file, 'r') as f: content = f.read()
                a, b, c, al, be, ga = parse_manual_lattice(content)
                sys_name, sg_name   = identify_crystal_system(a, b, c, al, be, ga)
                match = re.search(r"_chemical_formula_sum\s+[\"']?([A-Za-z0-9\s]+)[\"']?", content)
                form  = match.group(1) if match else "Unknown"
                mat_data.update({"formula": form, "crystal_system": sys_name, "space_group_symbol": sg_name})
            except: pass
        materials_list.append(mat_data)
    return materials_list



@app.get("/materials/{job_id}")
def materials(job_id: str):
    # First try the database (works for completed jobs across restarts)
    db_mats = database.get_materials_by_job(job_id)
    if db_mats:
        return {"materials": db_mats}

    # Fall back to in-memory per-job state (job still running or just finished)
    job = jobs.get(job_id)
    if job and job.get("extract_dir"):
        return {"materials": _get_materials_list(job["extract_dir"])}

    return {"materials": []}


# ===== MATERIAL DETAIL =====
@app.get("/material/{job_id}/{name}/download_cif")
def download_cif(job_id: str, name: str):
    from fastapi import HTTPException
    # Resolve extract_dir from per-job state
    job = jobs.get(job_id, {})
    extract_dir = job.get("extract_dir")
    if not extract_dir:
        raise HTTPException(status_code=404, detail="No job found for this job_id")
    target_file = extract_dir / f"{name}.cif"
    if not target_file.exists():
        raise HTTPException(status_code=404, detail="CIF file not found")
    return FileResponse(path=str(target_file), media_type="chemical/x-cif", filename=f"{name}.cif")


@app.get("/material/{job_id}/{name}")
def material_details(job_id: str, name: str):
    target_file = None
    temp_cif_path = None

    # Resolve extract_dir from per-job state
    job = jobs.get(job_id, {})
    job_extract_dir = job.get("extract_dir")

    # CASE 1: Check in-memory job's extract dir on disk
    if job_extract_dir:
        cif_data_active = _get_cif_content(job_extract_dir, name)
        if cif_data_active:
            import tempfile
            os.makedirs("tmp", exist_ok=True)
            fd, temp_cif_path = tempfile.mkstemp(suffix=".cif", dir="tmp", prefix="active_")
            with os.fdopen(fd, 'w') as f: f.write(cif_data_active)
            target_file = Path(temp_cif_path)
    
    # CASE 2: Historical job or missing from active disk (check DB)
    if not target_file or not target_file.exists():
        cif_data = database.get_material_cif(job_id, name)
        if cif_data:
            import tempfile
            os.makedirs("tmp", exist_ok=True)
            # Create a temporary CIF for analysis (CHGNet/Pymatgen)
            fd, temp_cif_path = tempfile.mkstemp(suffix=".cif", dir="tmp", prefix="hist_")
            with os.fdopen(fd, 'w') as f: f.write(cif_data)
            target_file = Path(temp_cif_path)

    # CASE 3: Final fallback to physical disk search if DB returned nothing
    if not target_file or not target_file.exists():
        # Search in all potential output subdirectories, allowing for indexed suffixes (e.g. name_0.cif)
        for path in OUTPUT_DIR.glob(f"**/{name}*.cif"):
            target_file = path
            break

    if not target_file or not target_file.exists():
        msg = f"Detailed data for '{name}' unavailable. The original job files may have been cleaned up or archived."
        return {"error": msg}

    a = b = c = 0.0
    alpha = beta = gamma = 90.0
    volume = density = 0.0
    formula = name
    chemical_system = "-"
    elements_list   = []
    atomic_positions = []
    avg_bond_length  = 0.0
    nearest_neighbors_str = "N/A"
    coordination_str      = "N/A"

    dft_properties = {
        "total_energy": "N/A", "formation_energy": "N/A",
        "max_force": "N/A",    "max_stress": "N/A",
        "stability_label": "N/A", "is_stable": None
    }

    try:
        dft_script    = Path("/home/cpad/mattergen/DFT/command_properties.py")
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
            total_e    = extract_float(r"Total energy:\s+([-\d.]+)\s+eV/atom", output)
            form_e     = extract_float(r"Formation energy:\s+([-\d.]+)\s+eV/atom", output)
            max_force  = extract_float(r"Max force:\s+([\d.]+)\s+eV/Å", output)
            max_stress = extract_float(r"Max stress:\s+([\d.]+)\s+GPa", output)
            stab_m     = re.search(r"Stability:\s+(.+)", output)
            capacity_m    = extract_float(r"Capacity \(mAh/g\)\s*:\s*([\d.]+)", output)
            voltage_m     = extract_float(r"Voltage \(V\)\s*:\s*([\d.]+)", output)
            e_above_hull  = extract_float(r"Energy Above Hull \(eV/atom\)\s*:\s*([-\d.]+)", output)
            e_density_m   = extract_float(r"Energy Density \(Wh/kg\)\s*:\s*([\d.]+)", output)
            mat_type_m    = re.search(r"Material Type\s*:\s*(.+)", output)
            e_vol_m    = extract_float(r"Energy Density \(Wh/L\)\s*:\s*([\d.]+)", output)
            li_frac_m  = extract_float(r"Li Extraction Fraction\s*:\s*([\d.]+)", output)
            v_source_m = re.search(r"Voltage Source\s*:\s*(.+)", output)
            n_atoms_m  = re.search(r"Atoms in unit cell\s*:\s*(\d+)", output)
            total_ev_m = extract_float(r"Total Energy \(eV\)\s*:\s*([-\d.]+)", output)
            if total_e is not None:
                dft_properties = {
                    "total_energy":           f"{total_e:.4f} eV/atom",
                    "formation_energy":       f"{form_e:.4f} eV/atom"       if form_e is not None else "N/A",
                    "max_force":              f"{max_force:.6f} eV/Å"        if max_force is not None else "N/A",
                    "max_stress":             f"{max_stress:.4f} GPa"        if max_stress is not None else "N/A",
                    "stability_label":        stab_m.group(1).strip()        if stab_m else "N/A",
                    "is_stable":              form_e < 0                     if form_e is not None else None,
                    "energy_above_hull":      f"{e_above_hull:.6f} eV/atom"  if e_above_hull is not None else "N/A",
                    "capacity":               f"{capacity_m:.2f} mAh/g"      if capacity_m is not None else "N/A",
                    "voltage":                f"{voltage_m:.2f} V"            if voltage_m is not None else "N/A",
                    "energy_density":         f"{e_density_m:.2f} Wh/kg"     if e_density_m is not None else "N/A",
                    "material_type":          mat_type_m.group(1).strip()    if mat_type_m else "N/A",
                    "n_atoms":                n_atoms_m.group(1).strip()     if n_atoms_m else "N/A",
                    "total_energy_ev":        f"{total_ev_m:.5f} eV"         if total_ev_m is not None else "N/A",
                    "li_extraction_fraction": f"{li_frac_m}"                 if li_frac_m is not None else "N/A",
                    "voltage_source":         v_source_m.group(1).strip()    if v_source_m else "N/A",
                    "energy_density_vol":     f"{e_vol_m:.2f} Wh/L"          if e_vol_m is not None else "N/A",
                }
    except subprocess.TimeoutExpired:
        dft_properties["stability_label"] = "Timed out"
    except Exception as e:
        print(f"CHGNet subprocess error: {e}")

    try:
        with open(target_file, "r") as f: cif_text = f.read()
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
            elements_list   = list(set(re.findall(r"([A-Z][a-z]?)", formula)))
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

    try:
        from pymatgen.io.cif import CifParser
        parser = CifParser(target_file, occupancy_tolerance=10.0)
        struct = parser.get_structures(primitive=False)[0]
        comp   = struct.composition
        lat    = struct.lattice
        a, b, c = lat.a, lat.b, lat.c
        alpha, beta, gamma = lat.alpha, lat.beta, lat.gamma
        volume  = round(struct.volume, 2)
        density = round(struct.density, 3)
        formula = comp.reduced_formula
        chemical_system = comp.chemical_system
        elements_list   = [str(e) for e in comp.elements]
        atomic_positions = []
        for site in struct:
            atomic_positions.append({
                "element": site.species_string,
                "x": round(site.frac_coords[0], 4),
                "y": round(site.frac_coords[1], 4),
                "z": round(site.frac_coords[2], 4)
            })
        bond_dists, coord_counts = [], {}
        for site in struct:
            neighbors = struct.get_neighbors(site, r=3.0)
            if neighbors:
                min_d  = min(nn.nn_distance for nn in neighbors)
                bonded = [nn for nn in neighbors if nn.nn_distance <= min_d * 1.2]
                el = site.species_string
                coord_counts.setdefault(el, []).append(len(bonded))
                bond_dists.extend(nn.nn_distance for nn in bonded)
        if bond_dists: avg_bond_length = round(sum(bond_dists) / len(bond_dists), 3)
        coord_summaries, nn_summaries = [], []
        for el, counts in coord_counts.items():
            avg_c = round(sum(counts) / len(counts), 1)
            coord_summaries.append(f"{el}: {avg_c}")
            nn_summaries.append(f"{el}: ~{int(round(avg_c))} atoms")
        if coord_summaries: coordination_str      = ", ".join(coord_summaries)
        if nn_summaries:    nearest_neighbors_str = ", ".join(nn_summaries)
    except Exception as e:
        print(f"Pymatgen parsing error: {e}")

    sys_name, sg_name = identify_crystal_system(a, b, c, alpha, beta, gamma)

    lattice_obj = {
        "a": round(a, 3) if a else 0, "b": round(b, 3) if b else 0, "c": round(c, 3) if c else 0,
        "alpha": round(alpha, 1) if alpha else 0, "beta": round(beta, 1) if beta else 0,
        "gamma": round(gamma, 1) if gamma else 0,
        "angles":  f"{round(alpha,1)}°, {round(beta,1)}°, {round(gamma,1)}°",
        "volume":  volume  if volume  > 0 else "N/A",
        "density": density if density > 0 else "N/A",
        "Z": 1
    }

    result = {
        "name": name, "formula": formula,
        "crystal_system": sys_name, "space_group": sg_name,
        "lattice": lattice_obj,
        "section_lattice":   lattice_obj,
        "section_symmetry":  {"crystal_system": sys_name, "space_group": sg_name, "point_group": "-"},
        "section_chemistry": {"chemical_system": chemical_system, "formula_pretty": formula, "elements": elements_list},
        "section_geometry":  {
            "avg_bond_length":   f"{avg_bond_length} Å" if avg_bond_length > 0 else "N/A",
            "nearest_neighbors": nearest_neighbors_str,
            "coordination":      coordination_str
        },
        "section_descriptors": {"packing_fraction": 0, "structural_complexity": 0},
        "section_dft":      dft_properties,
        "atomic_positions": atomic_positions
    }

    # Cleanup temp file if created
    if temp_cif_path and os.path.exists(temp_cif_path):
        try: os.remove(temp_cif_path)
        except: pass

    return result


# ===== EVALUATE =====
@app.get("/evaluate/status")
def evaluate_status():
    return {
        "running":  eval_running,
        "progress": eval_progress,
        "error":    eval_error,
        "metrics":  eval_metrics,
    }

@app.get("/evaluate/logs")
def get_evaluate_logs():
    return {"logs": eval_logs}

@app.post("/evaluate")
def evaluate(job_id: str):
    global eval_running, eval_progress, eval_logs, eval_error, eval_metrics

    if eval_running:
        return {"status": "already_running"}
    job = jobs.get(job_id)
    if job is None:
        return {"status": "error", "detail": f"Job '{job_id}' not found."}
    job_out_dir = job.get("out_dir")
    if not job_out_dir:
        return {"status": "error", "detail": "Job output directory not found."}
    if not EVALUATE_SCRIPT.exists():
        return {"status": "error", "detail": f"evaluate.py not found at {EVALUATE_SCRIPT}"}

    cmd = [MATTERGEN_PYTHON, str(EVALUATE_SCRIPT), str(job_out_dir)]

    def run_evaluate(execution_cmd: list):
        global eval_running, eval_progress, eval_logs, eval_error, eval_metrics
        eval_running  = True
        eval_progress = 0
        eval_logs     = []
        eval_error    = None
        eval_metrics  = None

        try:
            start_msg = f"Executing: {' '.join(execution_cmd)}"
            print(start_msg)
            eval_logs.append(start_msg)

            proc = subprocess.Popen(
                execution_cmd,
                cwd=str(MATTERGEN_ROOT),
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True
            )
            for line in proc.stdout:
                line = line.rstrip()
                if line:
                    print(line)
                    eval_logs.append(line)
                match = re.search(r"(\d+)%", line)
                if match:
                    eval_progress = int(match.group(1))

            proc.wait()

            if proc.returncode != 0:
                eval_error = f"evaluate.py exited with code {proc.returncode}"
                eval_logs.append(f"ERROR: {eval_error}")
            else:
                eval_logs.append("✅ Evaluation complete.")
                eval_progress = 100
                eval_metrics  = parse_sunv_metrics(eval_logs)

        except Exception as e:
            eval_error = str(e)
            eval_logs.append(f"ERROR: {e}")
            print(f"Evaluate error: {e}")
        finally:
            eval_running  = False
            eval_progress = 100

    thread = threading.Thread(target=run_evaluate, args=(cmd,), daemon=True)
    thread.start()

    return {
        "status": "started",
        "command_executed": " ".join(cmd),
        "output_path": str(job_out_dir)
    }


@app.get("/material_cif/{job_id}/{name}")
def material_cif(job_id: str, name: str):
    # Check DB first
    cif = database.get_material_cif(job_id, name)
    if cif:
        return {"cif": cif}

    # Search in-memory job's extract dir (also tries indexed variants like Name_0.cif)
    job = jobs.get(job_id, {})
    job_extract_dir = job.get("extract_dir")
    cif = _get_cif_content(job_extract_dir, name)
    if cif:
        return {"cif": cif}

    # Final fallback: scan entire output dir for matching CIF files
    for path in OUTPUT_DIR.glob(f"**/{name}*.cif"):
        with open(path, "r") as f:
            return {"cif": f.read()}

    return {"error": f"CIF structure for '{name}' could not be located."}