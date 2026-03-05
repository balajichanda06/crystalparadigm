import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, Sparkles, ChevronDown, ChevronRight } from "lucide-react";
import axios from "axios";
import Layout from "@/components/Layout";
import CrystalViewer from "@/components/CrystalViewer";
import { useAuth } from "@/contexts/AuthContext";
import "@/components/GenerateMaterials.css";

const API_BASE = "http://172.168.14.28:8000";

const VALID_ELEMENTS = new Set([
  "H", "He", "Li", "Be", "B", "C", "N", "O", "F", "Ne",
  "Na", "Mg", "Al", "Si", "P", "S", "Cl", "Ar", "K", "Ca",
  "Sc", "Ti", "V", "Cr", "Mn", "Fe", "Co", "Ni", "Cu", "Zn",
  "Ga", "Ge", "As", "Se", "Br", "Kr", "Rb", "Sr", "Y", "Zr",
  "Nb", "Mo", "Tc", "Ru", "Rh", "Pd", "Ag", "Cd", "In", "Sn",
  "Sb", "Te", "I", "Xe", "Cs", "Ba", "La", "Ce", "Pr", "Nd",
  "Pm", "Sm", "Eu", "Gd", "Tb", "Dy", "Ho", "Er", "Tm", "Yb",
  "Lu", "Hf", "Ta", "W", "Re", "Os", "Ir", "Pt", "Au", "Hg",
  "Tl", "Pb", "Bi", "Po", "At", "Rn", "Fr", "Ra", "Ac", "Th",
  "Pa", "U", "Np", "Pu", "Am", "Cm", "Bk", "Cf", "Es", "Fm",
  "Md", "No", "Lr", "Rf", "Db", "Sg", "Bh", "Hs", "Mt", "Ds",
  "Rg", "Cn", "Nh", "Fl", "Mc", "Lv", "Ts", "Og"
]);

function normalizeChemicalSystem(input: string) {
  if (!input) return input;
  return input.split('-').map(el =>
    el.length === 0 ? "" : el.charAt(0).toUpperCase() + el.slice(1).toLowerCase()
  ).join('-');
}

function validateField(paramName: string, value: string): string | null {
  if (!value || value.trim() === "") return "This field is required.";
  if (paramName === "chemical_system") {
    const parts = value.split('-').map(p => p.trim());
    if (parts.length === 0 || parts.some(p => p === ""))
      return "Use element symbols separated by hyphens, e.g. Li-O";
    const bad = parts.map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
      .find(p => !VALID_ELEMENTS.has(p));
    if (bad) return `"${bad}" is not a valid element symbol. Example: Li-O, Na-Fe-P`;
    return null;
  }
  if (paramName === "space_group") {
    const n = parseInt(value, 10);
    if (isNaN(n) || n < 1 || n > 230) return "Space group must be an integer between 1 and 230.";
    return null;
  }
  if (paramName === "mag_density") {
    const n = parseFloat(value);
    if (isNaN(n) || n < 0) return "Magnetic density must be a non-negative number (e.g. 0.15).";
    return null;
  }
  if (paramName === "band_gap") {
    const n = parseFloat(value);
    if (isNaN(n) || n < 0) return "Band gap must be a non-negative number in eV (e.g. 1.5).";
    return null;
  }
  if (paramName === "bulk_modulus") {
    const n = parseFloat(value);
    if (isNaN(n) || n <= 0) return "Bulk modulus must be a positive number in GPa (e.g. 150).";
    return null;
  }
  if (paramName === "hhi_score") {
    const n = parseFloat(value);
    if (isNaN(n) || n < 0 || n > 1) return "HHI score must be a number between 0 and 1 (e.g. 0.1).";
    return null;
  }
  if (paramName === "energy_above_hull") {
    const n = parseFloat(value);
    if (isNaN(n) || n < 0) return "Energy above hull must be a non-negative number in eV/atom (e.g. 0.05).";
    return null;
  }
  if (paramName === "formation_energy_per_atom") {
    const n = parseFloat(value);
    if (isNaN(n)) return "Formation energy must be a number in eV/atom (e.g. -1.5).";
    return null;
  }
  if (paramName === "specific_capacity_mAh_g") {
    const n = parseFloat(value);
    if (isNaN(n) || n < 0) return "Specific capacity must be a non-negative number in mAh/g (e.g. 40).";
    return null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractApiError(error: any): string {
  if (error?.response?.data) {
    const d = error.response.data;
    if (d.detail) {
      if (Array.isArray(d.detail)) return d.detail.map((e: { msg: string }) => e.msg).join(", ");
      return String(d.detail);
    }
    if (typeof d === "string") return d;
  }
  if (error?.message) return error.message;
  return "An unexpected error occurred. Please check your inputs and try again.";
}

interface ModelInput { name: string; label: string; placeholder: string; type: string; step?: string; }
interface Model { id: string; label: string; color?: string; inputs: ModelInput[]; }

const MODELS: Model[] = [
  { id: "chemical_system", label: "Chemical System", inputs: [{ name: "chemical_system", label: "Chemical System", placeholder: "Eg: Li-O", type: "text" }] },
  { id: "space_group", label: "Space Group", inputs: [{ name: "space_group", label: "Space Group", placeholder: "Eg: 225", type: "number" }] },
  { id: "dft_mag_density", label: "Magnetic Density (DFT)", inputs: [{ name: "mag_density", label: "Magnetic Density", placeholder: "Eg: 0.15", type: "number", step: "0.01" }] },
  { id: "dft_band_gap", label: "Band Gap (DFT)", inputs: [{ name: "band_gap", label: "Band Gap (eV)", placeholder: "Eg: 1.5", type: "number", step: "0.1" }] },
  { id: "ml_bulk_modulus", label: "Bulk Modulus (ML)", inputs: [{ name: "bulk_modulus", label: "Bulk Modulus (GPa)", placeholder: "Eg: 150", type: "number", step: "1" }] },
  { id: "dft_mag_density_hhi_score", label: "Magnetic Density & HHI", inputs: [{ name: "mag_density", label: "Magnetic Density", placeholder: "Eg: 0.15", type: "number", step: "0.01" }, { name: "hhi_score", label: "HHI Score", placeholder: "Eg: 0.1", type: "number", step: "0.01" }] },
  { id: "chemical_system_energy_above_hull", label: "Chemical System & Energy", inputs: [{ name: "chemical_system", label: "Chemical System", placeholder: "Eg: Li-O", type: "text" }, { name: "energy_above_hull", label: "Energy Above Hull (eV/atom)", placeholder: "Eg: 0.05", type: "number", step: "0.01" }] },
  { id: "battery_e_above_hull_bg_fe_per_atom", label: "Energy Above Hull & Band Gap & Formation Energy", color: "#22c55e", inputs: [{ name: "energy_above_hull", label: "Energy Above Hull (eV/atom)", placeholder: "Eg: 0.05", type: "number", step: "0.01" }, { name: "band_gap", label: "Band Gap (eV)", placeholder: "Eg: 1.2", type: "number", step: "0.01" }, { name: "formation_energy_per_atom", label: "Formation Energy per Atom (eV/atom)", placeholder: "Eg: -1.5", type: "number", step: "0.01" }] },
  { id: "chemicalsystem_bg_eah_feperatom", label: "Chemical System & Band Gap & Energy Above Hull & Formation Energy", color: "#22c55e", inputs: [{ name: "chemical_system", label: "Chemical System", placeholder: "Eg: Li-O", type: "text" }, { name: "band_gap", label: "Band Gap (eV)", placeholder: "Eg: 1.2", type: "number", step: "0.01" }, { name: "energy_above_hull", label: "Energy Above Hull (eV/atom)", placeholder: "Eg: 0.05", type: "number", step: "0.01" }, { name: "formation_energy_per_atom", label: "Formation Energy per Atom (eV/atom)", placeholder: "Eg: -1.5", type: "number", step: "0.01" }] },
  { id: "chemsys_bg_eah_feperatom_specificcapacity", label: "Chemical System & Band Gap & Energy Above Hull & Formation Energy & Specific Capacity", color: "#22c55e", inputs: [{ name: "chemical_system", label: "Chemical System", placeholder: "Eg: Li-O", type: "text" }, { name: "band_gap", label: "Band Gap (eV)", placeholder: "Eg: 1.2", type: "number", step: "0.01" }, { name: "energy_above_hull", label: "Energy Above Hull (eV/atom)", placeholder: "Eg: 0.05", type: "number", step: "0.01" }, { name: "formation_energy_per_atom", label: "Formation Energy per Atom (eV/atom)", placeholder: "Eg: -1.5", type: "number", step: "0.01" }, { name: "specific_capacity_mAh_g", label: "Specific Capacity (mAh/g)", placeholder: "Eg: 40", type: "number", step: "1" }] },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Material = Record<string, any>;

interface SunvMetrics {
  stability: number | null;
  uniqueness: number | null;
  novelty: number | null;
  validity: number | null;
}

const formatVector = (vec: unknown): string => {
  if (!vec) return "N/A";
  if (Array.isArray(vec)) return vec.map(n => typeof n === 'number' ? n.toFixed(2) : String(n)).join(", ");
  if (typeof vec === 'object' && vec !== null) {
    const entries = Object.entries(vec);
    if (entries.length === 0) return "N/A";
    return entries.map(([k, v]) => `${k}: ${typeof v === 'number' ? v.toFixed(2) : v}`).join(", ");
  }
  return String(vec);
};

// ── S.U.N.V Metric Card ──────────────────────────────────────────────────────
const METRIC_CONFIG = [
  { key: "stability", label: "Stability", icon: "🔬", desc: "Thermodynamically stable structures", color: "#f59e0b" },
  { key: "uniqueness", label: "Uniqueness", icon: "💎", desc: "Structurally distinct from each other", color: "#6366f1" },
  { key: "novelty", label: "Novelty", icon: "✨", desc: "Not present in training database", color: "#22c55e" },
  { key: "validity", label: "Validity", icon: "✅", desc: "Physically valid crystal structures", color: "#38bdf8" },
] as const;

function MetricCard({ label, icon, desc, color, value, animating }: {
  label: string; icon: string; desc: string; color: string;
  value: number | null; animating: boolean;
}) {
  const [displayed, setDisplayed] = useState(0);

  useEffect(() => {
    if (value === null || !animating) { setDisplayed(0); return; }
    let start = 0;
    const step = value / 40;
    const timer = setInterval(() => {
      start += step;
      if (start >= value) { setDisplayed(value); clearInterval(timer); }
      else setDisplayed(Math.round(start * 10) / 10);
    }, 30);
    return () => clearInterval(timer);
  }, [value, animating]);

  const pct = value ?? 0;
  const circumference = 2 * Math.PI * 28;
  const strokeDash = (pct / 100) * circumference;

  return (
    <div className="gm-metric-card">
      <div className="gm-metric-ring-wrap">
        <svg width="72" height="72" viewBox="0 0 72 72">
          {/* track */}
          <circle cx="36" cy="36" r="28" fill="none" stroke="hsl(220 15% 18%)" strokeWidth="5" />
          {/* fill */}
          <circle
            cx="36" cy="36" r="28" fill="none"
            stroke={color} strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={`${animating ? strokeDash : 0} ${circumference}`}
            strokeDashoffset="0"
            transform="rotate(-90 36 36)"
            style={{ transition: "stroke-dasharray 1.2s cubic-bezier(0.4,0,0.2,1)" }}
          />
        </svg>
        <div className="gm-metric-ring-label" style={{ color }}>
          {value === null ? "—" : `${animating ? displayed.toFixed(1) : value}%`}
        </div>
      </div>
      <div className="gm-metric-icon">{icon}</div>
      <div className="gm-metric-name">{label}</div>
      <div className="gm-metric-desc">{desc}</div>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────
const AIGeneratorPage = () => {
  const { token } = useAuth();
  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [detailedData, setDetailedData] = useState<Material | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [modelParams, setModelParams] = useState<Record<string, string>>({});
  const [numMaterials, setNumMaterials] = useState(1);
  const [guidanceFactor, setGuidanceFactor] = useState<number>(2.0);
  const numDiffusionSteps = 1000; // fixed — model always uses 1000 steps
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const logsEndRef = useRef<HTMLDivElement>(null);
  const logsContainerRef = useRef<HTMLDivElement>(null);
  const [genDuration, setGenDuration] = useState<number | null>(null);
  const genStartTimeRef = useRef<number>(0);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);

  // ── Evaluate state ──────────────────────────────────────────────────────
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalProgress, setEvalProgress] = useState(0);
  const [evalLogs, setEvalLogs] = useState<string[]>([]);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evalDone, setEvalDone] = useState(false);
  const [sunvMetrics, setSunvMetrics] = useState<SunvMetrics | null>(null);
  const [metricsAnimating, setMetricsAnimating] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('lattice');
  const evalLogsRef = useRef<HTMLDivElement>(null);

  const selectedModel = MODELS.find(m => m.id === selectedModelId);

  const handleModelChange = (modelId: string) => {
    setSelectedModelId(modelId);
    setModelParams({});
    setNumMaterials(1);
    setGuidanceFactor(2.0);
    setMaterials([]);
    setFieldErrors({});
    setApiError(null);
    setLogs([]);
    setSunvMetrics(null);
    setEvalDone(false);
  };

  const handleParamChange = (e: React.ChangeEvent<HTMLInputElement>, paramName: string) => {
    const value = e.target.value;
    setModelParams({ ...modelParams, [paramName]: value });
    if (fieldErrors[paramName]) setFieldErrors(prev => { const n = { ...prev }; delete n[paramName]; return n; });
    setApiError(null);
  };

  // ── Evaluate handler ────────────────────────────────────────────────────
  const handleEvaluate = async () => {
    if (evalLoading) return;
    setEvalLoading(true);
    setEvalProgress(0);
    setEvalLogs([]);
    setEvalError(null);
    setEvalDone(false);
    setSunvMetrics(null);
    setMetricsAnimating(false);

    try {
      await axios.post(`${API_BASE}/evaluate`, {}, { headers: authHeaders, params: { job_id: currentJobId } });

      const interval = setInterval(async () => {
        try {
          const [statusRes, logsRes] = await Promise.all([
            axios.get(`${API_BASE}/evaluate/status`, { headers: authHeaders }),
            axios.get(`${API_BASE}/evaluate/logs`, { headers: authHeaders }).catch(() => ({ data: { logs: [] } }))
          ]);

          setEvalProgress(statusRes.data.progress ?? 0);

          const lines: string[] = logsRes.data.logs || [];
          if (lines.length > 0) {
            setEvalLogs(lines);
            setTimeout(() => {
              if (evalLogsRef.current)
                evalLogsRef.current.scrollTop = evalLogsRef.current.scrollHeight;
            }, 50);
          }

          if (statusRes.data.error) {
            clearInterval(interval);
            setEvalLoading(false);
            setEvalError(statusRes.data.error);
            return;
          }

          if (!statusRes.data.running) {
            clearInterval(interval);
            setEvalLoading(false);
            setEvalDone(true);
            if (statusRes.data.metrics) {
              setSunvMetrics(statusRes.data.metrics);
              // Small delay so the cards render before animating
              setTimeout(() => setMetricsAnimating(true), 100);
            }
          }
        } catch {
          clearInterval(interval);
          setEvalLoading(false);
          setEvalError("Polling failed. Check the backend.");
        }
      }, 2000);

    } catch {
      setEvalLoading(false);
      setEvalError("Failed to start evaluation. Is the backend running?");
    }
  };

  // ── Generate handler ────────────────────────────────────────────────────
  const handleGenerate = async () => {
    if (loading) return;

    const errors: Record<string, string> = {};
    if (selectedModel) {
      for (const input of selectedModel.inputs) {
        const err = validateField(input.name, modelParams[input.name] || "");
        if (err) errors[input.name] = err;
      }
    }
    if (Object.keys(errors).length > 0) { setFieldErrors(errors); return; }

    setFieldErrors({});
    setApiError(null);
    setLogs([]);
    setGenDuration(null);
    genStartTimeRef.current = performance.now();
    setLoading(true);
    setProgress(0);
    setMaterials([]);
    setSelectedMaterial(null);
    setSunvMetrics(null);
    setEvalDone(false);
    setEvalLogs([]);
    setEvalError(null);

    const params = { ...modelParams };
    if (params.chemical_system) params.chemical_system = normalizeChemicalSystem(params.chemical_system);

    try {
      const startRes = await axios.post(`${API_BASE}/generate`, {
        model_name: selectedModelId,
        batch_size: parseInt(String(numMaterials), 10),
        guidance_factor: guidanceFactor,
        num_diffusion_steps: numDiffusionSteps,
        ...params
      }, { headers: authHeaders });

      const jobId = startRes.data.job_id;
      setCurrentJobId(jobId);

      const interval = setInterval(async () => {
        try {
          const [statusRes, logsRes] = await Promise.all([
            axios.get(`${API_BASE}/status/${jobId}`, { headers: authHeaders }),
            axios.get(`${API_BASE}/logs/${jobId}`, { headers: authHeaders }).catch(() => ({ data: { logs: [] } }))
          ]);

          setProgress(statusRes.data.progress);

          const newLines: string[] = logsRes.data.logs || logsRes.data.output || [];
          if (newLines.length > 0) {
            setLogs(newLines);
            setTimeout(() => {
              if (logsContainerRef.current)
                logsContainerRef.current.scrollTop = logsContainerRef.current.scrollHeight;
            }, 50);
          }

          if (statusRes.data.error) {
            clearInterval(interval);
            setLoading(false);
            setApiError(statusRes.data.error);
            return;
          }

          if (!statusRes.data.running) {
            clearInterval(interval);
            const matRes = await axios.get(`${API_BASE}/materials/${jobId}`, { headers: authHeaders });
            const mats = matRes.data.materials;
            if (!mats || mats.length === 0) {
              setApiError("Generation completed but no materials were returned. Try different parameters.");
            } else {
              setMaterials(mats);
              // Use backend time_taken if available, otherwise fallback to local calculation
              setGenDuration(statusRes.data.time_taken || (performance.now() - genStartTimeRef.current) / 1000);
            }
            setLoading(false);
          }
        } catch (err) {
          console.error("Error polling status:", err);
          clearInterval(interval);
          setLoading(false);
          setApiError(extractApiError(err));
        }
      }, 3000);
    } catch (error) {
      console.error("Error starting generation:", error);
      setLoading(false);
      setApiError(extractApiError(error));
    }
  };

  useEffect(() => {
    if (!selectedMaterial) return;
    const loadDescription = async () => {
      try {
        const response = await axios.post(`${API_BASE}/generate_description`, {
          formula: selectedMaterial.formula || selectedMaterial.reduced_formula,
          sys_name: selectedMaterial.crystal_system,
          sg_name: selectedMaterial.space_group_symbol
        }, { headers: authHeaders });
        let desc = "";
        if (typeof response.data === 'string') desc = response.data;
        else if (response.data?.description) desc = response.data.description;
        else if (response.data?.content) desc = response.data.content;
        setSelectedMaterial(prev => prev ? ({ ...prev, description: desc || "No description available." }) : prev);
      } catch {
        setSelectedMaterial(prev => prev ? ({ ...prev, description: "Description unavailable (API Error)." }) : prev);
      }
    };
    loadDescription();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMaterial?.name]);

  useEffect(() => {
    if (selectedMaterial?.name) {
      setDetailedData(null);
      // We need a job ID here, or we can use a generic "last" if the backend supports it.
      // Given the previous fixes, the backend expects material/{job_id}/{name}
      // Since we don't have the current job ID in the material detail view yet (it's not saved to the Material object),
      // for now, we'll assume the backend should serve it. 
      // Actually, I'll update the backend to also allow fetching without job_id if it's the current session.
      axios.get(`${API_BASE}/material/${currentJobId || "current"}/${selectedMaterial.name}`, { headers: authHeaders })
        .then(res => setDetailedData(res.data))
        .catch(err => console.error("Failed to fetch detailed data:", err));
    } else {
      setDetailedData(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMaterial?.name]);

  const handleDownloadCif = async () => {
    if (!selectedMaterial?.name) return;
    const formula = selectedMaterial.formula || selectedMaterial.reduced_formula || selectedMaterial.name;
    try {
      const response = await axios.get(`${API_BASE}/material/${currentJobId || "current"}/${selectedMaterial.name}/download_cif`, {
        responseType: 'blob',
        headers: authHeaders
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/plain' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${formula}.cif`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) { console.error('Download failed:', error); }
  };

  return (
    <Layout>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-grid-pattern opacity-20" />
        <div className="container relative mx-auto px-6 py-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm text-primary">
              <Sparkles className="h-4 w-4" /> Generative AI
            </div>
            <h1 className="font-display text-4xl font-bold text-foreground md:text-5xl">
              AI-Powered Material Generation Platform
            </h1>
            <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
              Our diffusion-based generative models, trained on structured crystallographic and
              materials-property datasets from peer-reviewed publications, propose novel material
              compositions based on user-defined constraints.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Main Generator Section */}
      <section className="container mx-auto px-6 py-16">
        <div className="gm-root">

          {/* Model Selection & Input */}
          {!selectedMaterial && (
            <div className="gm-generator-section">

              {!selectedModelId ? (
                <div className="gm-model-selection-view">
                  <h2 className="gm-section-subtitle">
                    <Brain className="inline h-6 w-6 mr-2 text-primary" style={{ verticalAlign: 'middle' }} />
                    Select a Fine-Tuned Model
                  </h2>
                  <div className="gm-model-grid">
                    {MODELS.map(model => (
                      <div key={model.id} className="gm-model-card" onClick={() => handleModelChange(model.id)}>
                        <h3 className="gm-model-name" style={model.color ? { color: model.color } : {}}>{model.label}</h3>
                        <div className="gm-model-arrow">→</div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="gm-model-input-view">
                  <button className="gm-btn-back-model" onClick={() => { setSelectedModelId(null); setModelParams({}); setMaterials([]); setFieldErrors({}); setApiError(null); setSunvMetrics(null); setEvalDone(false); }}>
                    ← Back to Models
                  </button>
                  <div className="gm-params-container">
                    <p className="gm-generation-hint">
                      Generate materials based on <span className="gm-highlight">{selectedModel?.label}</span>
                    </p>
                    <div className="gm-inputs-grid">
                      {selectedModel?.inputs.map(input => (
                        <div key={input.name} className="gm-input-group">
                          <label className="gm-input-label">{input.label}</label>
                          <input
                            type={input.type} step={input.step}
                            className={`gm-param-input${fieldErrors[input.name] ? ' gm-param-input--error' : ''}`}
                            placeholder={input.placeholder}
                            value={modelParams[input.name] || ""}
                            onChange={(e) => handleParamChange(e, input.name)}
                          />
                          {fieldErrors[input.name] && <span className="gm-field-error">⚠ {fieldErrors[input.name]}</span>}
                        </div>
                      ))}
                      <div className="gm-input-group">
                        <label className="gm-input-label">Number of Materials</label>
                        <input type="number" min="1" max="100" className="gm-param-input" value={numMaterials} onChange={(e) => setNumMaterials(parseInt(e.target.value))} />
                      </div>
                      <div className="gm-input-group">
                        <label className="gm-input-label">Guidance Factor</label>
                        <input type="number" min="0" step="0.1" className="gm-param-input" value={guidanceFactor} onChange={(e) => { const val = parseFloat(e.target.value); setGuidanceFactor(isNaN(val) ? 2.0 : val); }} />
                      </div>

                    </div>

                    {apiError && (
                      <div className="gm-api-error">
                        <span className="gm-api-error-icon">✕</span>
                        <div>
                          <div className="gm-api-error-title">Generation Failed</div>
                          <div className="gm-api-error-body">{apiError}</div>
                        </div>
                      </div>
                    )}
                    <div className="gm-generate-actions">
                      <button className="gm-btn-generate" onClick={handleGenerate} disabled={loading}>
                        {loading ? "Generating Materials..." : "Generate New Materials"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {loading && (
                <div className="gm-progress-container">
                  <div className="gm-progress-track">
                    <div className="gm-progress-fill" style={{ width: `${progress}%` }} />
                  </div>
                  <div className="gm-progress-text">{progress}% Completed</div>
                  <div className="gm-console">
                    <div className="gm-console-header">
                      <span className="gm-console-dot" style={{ background: '#ef4444' }} />
                      <span className="gm-console-dot" style={{ background: '#f59e0b' }} />
                      <span className="gm-console-dot" style={{ background: '#22c55e' }} />
                      <span className="gm-console-title">Backend Output</span>
                    </div>
                    <div className="gm-console-body" ref={logsContainerRef}>
                      {logs.length === 0 ? (
                        <span className="gm-console-line gm-console-muted">Waiting for output...</span>
                      ) : (
                        logs.map((line, i) => (
                          <div key={i} className={`gm-console-line${line.startsWith('ERROR') || line.includes('Error') || line.includes('error') ? ' gm-console-error' : line.startsWith('INFO') ? ' gm-console-info' : line.includes('%') ? ' gm-console-progress' : ''}`}>
                            {line}
                          </div>
                        ))
                      )}
                      <div ref={logsEndRef} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Materials Table */}
          {!selectedMaterial && materials.length > 0 && (
            <div className="gm-table-container">
              {genDuration && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={{ padding: '0.75rem 1rem', marginBottom: '1.25rem', borderRadius: '10px', background: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.2)', color: '#4ade80', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}
                >
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 8px #22c55e' }} />
                  <span>Generation completed successfully in <strong style={{ color: '#fff' }}>{genDuration.toFixed(2)} seconds</strong></span>
                </motion.div>
              )}
              <table className="gm-table">
                <thead>
                  <tr>
                    <th>Name</th><th>Formula</th><th>Elements</th><th>Crystal System</th>
                    <th>Space Group</th><th>Elemental Fraction</th><th>Avg. Electronegativity</th><th>Valence Electrons</th>
                  </tr>
                </thead>
                <tbody>
                  {materials.map((m, i) => (
                    <tr key={i} onClick={() => setSelectedMaterial(m)}>
                      <td className="gm-col-formula">{String(m.name)}</td>
                      <td>{String(m.formula || m.reduced_formula || "N/A")}</td>
                      <td className="gm-col-number">{String(m.number_of_elements || "-")}</td>
                      <td>{String(m.crystal_system || "-")}</td>
                      <td>{String(m.space_group_symbol || "")}{m.space_group_number ? ` (${m.space_group_number})` : ""}</td>
                      <td>{formatVector(m.elemental_fraction_vector)}</td>
                      <td className="gm-col-number">{m.avg_electronegativity != null && !isNaN(m.avg_electronegativity) ? Number(m.avg_electronegativity).toFixed(3) : "-"}</td>
                      <td className="gm-col-number">{m.valence_electrons ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ══ EVALUATE SECTION ══════════════════════════════════════════════ */}
          {!selectedMaterial && materials.length > 0 && (
            <div className="gm-evaluate-actions">
              <div className="gm-evaluate-wrapper">

                <h3 className="gm-evaluate-label">Evaluate to find S.U.N.V properties</h3>

                <button className="gm-btn-evaluate" onClick={handleEvaluate} disabled={evalLoading || loading}>
                  <span className="gm-evaluate-icon">🔍</span>
                  <span>{evalLoading ? "Evaluating…" : evalDone ? "Re-Evaluate" : "Evaluate Materials"}</span>
                </button>

                {/* Live progress bar while running */}
                {evalLoading && (
                  <div className="gm-progress-container" style={{ marginTop: '1rem' }}>
                    <div className="gm-progress-track">
                      <div className="gm-progress-fill" style={{ width: `${evalProgress}%` }} />
                    </div>
                    <div className="gm-progress-text">{evalProgress}% Completed</div>
                  </div>
                )}

                {/* Live console while running */}
                {(evalLoading) && (
                  <div className="gm-console" style={{ width: '100%', marginTop: '0.75rem' }}>
                    <div className="gm-console-header">
                      <span className="gm-console-dot" style={{ background: '#ef4444' }} />
                      <span className="gm-console-dot" style={{ background: '#f59e0b' }} />
                      <span className="gm-console-dot" style={{ background: '#22c55e' }} />
                      <span className="gm-console-title">Evaluate Output</span>
                    </div>
                    <div className="gm-console-body" ref={evalLogsRef}>
                      {evalLogs.length === 0
                        ? <span className="gm-console-line gm-console-muted">Starting evaluation…</span>
                        : evalLogs.map((line, i) => (
                          <div key={i} className={`gm-console-line${line.includes('ERROR') || line.includes('error') ? ' gm-console-error' : line.startsWith('INFO') ? ' gm-console-info' : line.includes('%') ? ' gm-console-progress' : line.includes('✅') ? ' gm-console-info' : ''}`}>
                            {line}
                          </div>
                        ))
                      }
                    </div>
                  </div>
                )}

                {/* Error banner */}
                {evalError && (
                  <div className="gm-api-error" style={{ marginTop: '0.75rem', width: '100%' }}>
                    <span className="gm-api-error-icon">✕</span>
                    <div>
                      <div className="gm-api-error-title">Evaluation Failed</div>
                      <div className="gm-api-error-body">{evalError}</div>
                    </div>
                  </div>
                )}

                {/* ── S.U.N.V Metrics Box ─────────────────────────────────── */}
                {evalDone && !evalError && (
                  <div className="gm-metrics-box">
                    <div className="gm-metrics-header">
                      <span className="gm-metrics-title">Evaluation Results</span>
                      <span className="gm-metrics-subtitle">Stability · Uniqueness · Novelty · Validity</span>
                    </div>
                    <div className="gm-metrics-grid">
                      {METRIC_CONFIG.map(m => (
                        <MetricCard
                          key={m.key}
                          label={m.label}
                          icon={m.icon}
                          desc={m.desc}
                          color={m.color}
                          value={sunvMetrics ? sunvMetrics[m.key] : null}
                          animating={metricsAnimating}
                        />
                      ))}
                    </div>
                    {sunvMetrics && Object.values(sunvMetrics).every(v => v === null) && (
                      <p className="gm-metrics-fallback">
                        Evaluation completed — metrics not found in script output.<br />
                        Check the console above for raw results.
                      </p>
                    )}
                  </div>
                )}

              </div>
            </div>
          )}

          {/* Detail View */}
          {selectedMaterial && (
            <div className="gm-detail-view">
              <button onClick={() => setSelectedMaterial(null)} className="gm-btn-back">← Back to Collection</button>
              <div className="gm-split-layout">
                <div className="gm-info-panel">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                    <h3 className="gm-info-title" style={{ margin: 0 }}>Material Properties</h3>
                    <button onClick={handleDownloadCif} title={`Download ${selectedMaterial?.name}.cif`}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.9rem', borderRadius: '8px', border: '1px solid rgba(255,165,0,0.4)', background: 'rgba(255,165,0,0.08)', color: '#f5a623', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', letterSpacing: '0.03em', transition: 'background 0.2s, border-color 0.2s' }}
                      onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,165,0,0.18)'; e.currentTarget.style.borderColor = 'rgba(255,165,0,0.7)'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,165,0,0.08)'; e.currentTarget.style.borderColor = 'rgba(255,165,0,0.4)'; }}
                    >⬇ Download CIF</button>
                  </div>

                  <div className="gm-section" style={{ marginTop: 0 }}>
                    <div className="gm-property-row"><span className="gm-property-label">Formula</span><span>{detailedData?.formula || selectedMaterial?.formula || "Loading..."}</span></div>
                    <div className="gm-property-row"><span className="gm-property-label">Chemical System</span><span>{detailedData?.section_chemistry?.chemical_system || "Loading..."}</span></div>
                    <div className="gm-property-row">
                      <span className="gm-property-label">Stability</span>
                      <span style={{ fontWeight: 600, color: detailedData?.section_dft?.is_stable === true ? "#16a34a" : detailedData?.section_dft?.is_stable === false ? "#dc2626" : "#6b7280" }}>
                        {detailedData?.section_dft?.stability_label || "N/A"}
                        {detailedData?.section_dft?.is_stable === true && " ✓"}
                        {detailedData?.section_dft?.is_stable === false && " ✗"}
                      </span>
                    </div>
                    <div className="gm-property-row"><span className="gm-property-label">Energy Above Hull</span><span>{detailedData?.section_dft?.energy_above_hull || "N/A"}</span></div>
                    <div className="gm-property-row"><span className="gm-property-label">Space Group</span><span>{detailedData?.space_group || selectedMaterial?.space_group_symbol || "N/A"}</span></div>
                  </div>

                  <div className="gm-section" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '4px', scrollbarWidth: 'none' }}>
                      {[
                        { id: 'lattice', label: 'Lattice' },
                        { id: 'dft', label: 'DFT' },
                        { id: 'bonding', label: 'Bonding' },
                        { id: 'atomic', label: 'Atomic' }
                      ].map(cat => (
                        <button
                          key={cat.id}
                          onClick={() => setActiveCategory(cat.id)}
                          style={{
                            padding: '0.4rem 0.8rem',
                            borderRadius: '6px',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            transition: 'all 0.2s',
                            background: activeCategory === cat.id ? 'rgba(255,165,0,0.15)' : 'transparent',
                            color: activeCategory === cat.id ? '#f5a623' : '#9ca3af',
                            border: activeCategory === cat.id ? '1px solid rgba(255,165,0,0.3)' : '1px solid transparent'
                          }}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="gm-section" style={{ marginTop: '1rem' }}>
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeCategory}
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        {activeCategory === 'lattice' && (
                          <>
                            <div className="gm-property-row">
                              <span className="gm-property-label">Lattice Parameters</span>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                                <span>a={detailedData?.lattice?.a?.toFixed(2) || "-"} b={detailedData?.lattice?.b?.toFixed(2) || "-"} c={detailedData?.lattice?.c?.toFixed(2) || "-"} Å</span>
                                <span style={{ fontSize: '0.9em', color: 'hsla(0,0%,100%,0.6)' }}>α={detailedData?.lattice?.alpha?.toFixed(1) || "-"}° β={detailedData?.lattice?.beta?.toFixed(1) || "-"}° γ={detailedData?.lattice?.gamma?.toFixed(1) || "-"}°</span>
                              </div>
                            </div>
                            <div className="gm-property-row"><span className="gm-property-label">Volume</span><span>{detailedData?.lattice?.volume ? `${detailedData.lattice.volume} Å³` : "N/A"}</span></div>
                            <div className="gm-property-row"><span className="gm-property-label">Density</span><span>{detailedData?.lattice?.density ? `${detailedData.lattice.density} g/cm³` : "N/A"}</span></div>
                          </>
                        )}

                        {activeCategory === 'dft' && (
                          <>
                            {!detailedData ? (
                              <div>{[...Array(5)].map((_, i) => (<div key={i} className="gm-property-row"><span className="gm-property-label" style={{ background: '#e5e7eb', borderRadius: 4, color: 'transparent', minWidth: 100 }}>—</span><span style={{ background: '#e5e7eb', borderRadius: 4, color: 'transparent', minWidth: 80 }}>—</span></div>))}</div>
                            ) : (
                              <>
                                <div className="gm-property-row"><span className="gm-property-label">Total Energy</span><span>{detailedData?.section_dft?.total_energy || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Formation Energy</span><span>{detailedData?.section_dft?.formation_energy || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Max Force</span><span>{detailedData?.section_dft?.max_force || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Max Stress</span><span>{detailedData?.section_dft?.max_stress || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Capacity</span><span>{detailedData?.section_dft?.capacity || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Voltage</span><span>{detailedData?.section_dft?.voltage || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Energy Density</span><span>{detailedData?.section_dft?.energy_density || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Material Type</span><span>{detailedData?.section_dft?.material_type || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Atoms in Unit Cell</span><span>{detailedData?.section_dft?.n_atoms || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Total Energy (eV)</span><span>{detailedData?.section_dft?.total_energy_ev || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Li Extraction Fraction</span><span>{detailedData?.section_dft?.li_extraction_fraction ?? "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Voltage Source</span><span>{detailedData?.section_dft?.voltage_source || "N/A"}</span></div>
                                <div className="gm-property-row"><span className="gm-property-label">Energy Density (Wh/L)</span><span>{detailedData?.section_dft?.energy_density_vol || "N/A"}</span></div>
                              </>
                            )}
                          </>
                        )}

                        {activeCategory === 'bonding' && (
                          <>
                            <div className="gm-property-row"><span className="gm-property-label">Bond Lengths</span><span>{detailedData?.section_geometry?.avg_bond_length || "N/A"}</span></div>
                            <div className="gm-property-row"><span className="gm-property-label">Nearest Neighbors</span><span>{detailedData?.section_geometry?.nearest_neighbors || "N/A"}</span></div>
                            <div className="gm-property-row"><span className="gm-property-label">Coordination</span><span>{detailedData?.section_geometry?.coordination || "N/A"}</span></div>
                          </>
                        )}

                        {activeCategory === 'atomic' && (
                          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                            <table className="gm-atomic-table">
                              <thead><tr><th>Element</th><th>x (a)</th><th>y (b)</th><th>z (c)</th></tr></thead>
                              <tbody>
                                {(detailedData?.atomic_positions || []).map((atom: { element: string; x: number; y: number; z: number }, index: number) => (
                                  <tr key={index}><td>{atom.element}</td><td>{atom.x?.toFixed(4)}</td><td>{atom.y?.toFixed(4)}</td><td>{atom.z?.toFixed(4)}</td></tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>
                <div className="gm-viewer-panel">
                  <h2 className="gm-material-title">{selectedMaterial.formula || selectedMaterial.name}</h2>
                  <CrystalViewer materialName={selectedMaterial.name} jobId="current" token={token} />
                  <div className="gm-desc-box">
                    <div className="gm-desc-header">
                      <span style={{ fontSize: '1.25rem' }}>ℹ️</span>
                      <h3 className="gm-desc-title">Material Description</h3>
                    </div>
                    <div className="gm-desc-body">
                      {selectedMaterial.description ? (
                        <p>{selectedMaterial.description}</p>
                      ) : (
                        <div>
                          <div className="gm-pulse-line" style={{ width: '75%' }} />
                          <div className="gm-pulse-line" style={{ width: '100%' }} />
                          <div className="gm-pulse-line" style={{ width: '83%' }} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>


              </div>
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
};

export default AIGeneratorPage;