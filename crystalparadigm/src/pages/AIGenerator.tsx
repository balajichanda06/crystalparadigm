import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Brain, Sparkles } from "lucide-react";
import axios from "axios";
import Layout from "@/components/Layout";
import CrystalViewer from "@/components/CrystalViewer";
import "@/components/GenerateMaterials.css";

const API_BASE = "http://172.168.14.28:8000";

// All 118 valid chemical element symbols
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

/** Validate a single field value given its param name.
 *  Returns an error string, or null if valid. */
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
    if (isNaN(n) || n < 1 || n > 230)
      return "Space group must be an integer between 1 and 230.";
    return null;
  }

  if (paramName === "mag_density") {
    const n = parseFloat(value);
    if (isNaN(n) || n < 0)
      return "Magnetic density must be a non-negative number (e.g. 0.15).";
    return null;
  }

  if (paramName === "band_gap") {
    const n = parseFloat(value);
    if (isNaN(n) || n < 0)
      return "Band gap must be a non-negative number in eV (e.g. 1.5).";
    return null;
  }

  if (paramName === "bulk_modulus") {
    const n = parseFloat(value);
    if (isNaN(n) || n <= 0)
      return "Bulk modulus must be a positive number in GPa (e.g. 150).";
    return null;
  }

  if (paramName === "hhi_score") {
    const n = parseFloat(value);
    if (isNaN(n) || n < 0 || n > 1)
      return "HHI score must be a number between 0 and 1 (e.g. 0.1).";
    return null;
  }

  if (paramName === "energy_above_hull") {
    const n = parseFloat(value);
    if (isNaN(n) || n < 0)
      return "Energy above hull must be a non-negative number in eV/atom (e.g. 0.05).";
    return null;
  }

  return null;
}

/** Extract a human-friendly message from an Axios/fetch error. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractApiError(error: any): string {
  if (error?.response?.data) {
    const d = error.response.data;
    // FastAPI detail field
    if (d.detail) {
      if (Array.isArray(d.detail)) return d.detail.map((e: { msg: string }) => e.msg).join(", ");
      return String(d.detail);
    }
    // Plain string body
    if (typeof d === "string") return d;
  }
  if (error?.message) return error.message;
  return "An unexpected error occurred. Please check your inputs and try again.";
}

interface ModelInput {
  name: string;
  label: string;
  placeholder: string;
  type: string;
  step?: string;
}

interface Model {
  id: string;
  label: string;
  inputs: ModelInput[];
}

const MODELS: Model[] = [
  {
    id: "chemical_system",
    label: "Chemical System",
    inputs: [{ name: "chemical_system", label: "Chemical System", placeholder: "Eg: Li-O", type: "text" }]
  },
  {
    id: "space_group",
    label: "Space Group",
    inputs: [{ name: "space_group", label: "Space Group", placeholder: "Eg: 225", type: "number" }]
  },
  {
    id: "dft_mag_density",
    label: "Magnetic Density (DFT)",
    inputs: [{ name: "mag_density", label: "Magnetic Density", placeholder: "Eg: 0.15", type: "number", step: "0.01" }]
  },
  {
    id: "dft_band_gap",
    label: "Band Gap (DFT)",
    inputs: [{ name: "band_gap", label: "Band Gap (eV)", placeholder: "Eg: 1.5", type: "number", step: "0.1" }]
  },
  {
    id: "ml_bulk_modulus",
    label: "Bulk Modulus (ML)",
    inputs: [{ name: "bulk_modulus", label: "Bulk Modulus (GPa)", placeholder: "Eg: 150", type: "number", step: "1" }]
  },
  {
    id: "dft_mag_density_hhi_score",
    label: "Magnetic Density & HHI",
    inputs: [
      { name: "mag_density", label: "Magnetic Density", placeholder: "Eg: 0.15", type: "number", step: "0.01" },
      { name: "hhi_score", label: "HHI Score", placeholder: "Eg: 0.1", type: "number", step: "0.01" }
    ]
  },
  {
    id: "chemical_system_energy_above_hull",
    label: "Chemical System & Energy",
    inputs: [
      { name: "chemical_system", label: "Chemical System", placeholder: "Eg: Li-O", type: "text" },
      { name: "energy_above_hull", label: "Energy Above Hull (eV/atom)", placeholder: "Eg: 0.05", type: "number", step: "0.01" }
    ]
  }
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Material = Record<string, any>;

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

const AIGeneratorPage = () => {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [detailedData, setDetailedData] = useState<Material | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [modelParams, setModelParams] = useState<Record<string, string>>({});
  const [numMaterials, setNumMaterials] = useState(1);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const logsEndRef = useRef<HTMLDivElement>(null);

  const selectedModel = MODELS.find(m => m.id === selectedModelId);

  const handleModelChange = (modelId: string) => {
    setSelectedModelId(modelId);
    setModelParams({});
    setNumMaterials(1);
    setMaterials([]);
    setFieldErrors({});
    setApiError(null);
    setLogs([]);
  };

  const handleParamChange = (e: React.ChangeEvent<HTMLInputElement>, paramName: string) => {
    const value = e.target.value;
    setModelParams({ ...modelParams, [paramName]: value });
    // Clear field error on change
    if (fieldErrors[paramName]) {
      setFieldErrors(prev => { const n = { ...prev }; delete n[paramName]; return n; });
    }
    setApiError(null);
  };

  const handleGenerate = async () => {
    if (loading) return;

    // Run per-field validation
    const errors: Record<string, string> = {};
    if (selectedModel) {
      for (const input of selectedModel.inputs) {
        const err = validateField(input.name, modelParams[input.name] || "");
        if (err) errors[input.name] = err;
      }
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setApiError(null);
    setLogs([]);
    setLoading(true);
    setProgress(0);
    setMaterials([]);
    setSelectedMaterial(null);

    const params = { ...modelParams };
    if (params.chemical_system) params.chemical_system = normalizeChemicalSystem(params.chemical_system);

    try {
      await axios.post(`${API_BASE}/generate`, {
        model_name: selectedModelId,
        batch_size: parseInt(String(numMaterials), 10),
        ...params
      });

      const interval = setInterval(async () => {
        try {
          const [statusRes, logsRes] = await Promise.all([
            axios.get(`${API_BASE}/status`),
            axios.get(`${API_BASE}/logs`).catch(() => ({ data: { logs: [] } }))
          ]);

          setProgress(statusRes.data.progress);

          // Append new log lines
          const newLines: string[] = logsRes.data.logs || logsRes.data.output || [];
          if (newLines.length > 0) {
            setLogs(newLines);
            // auto-scroll
            setTimeout(() => logsEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
          }

          // Backend may report an error in the status payload
          if (statusRes.data.error) {
            clearInterval(interval);
            setLoading(false);
            setApiError(statusRes.data.error);
            return;
          }

          if (!statusRes.data.running) {
            clearInterval(interval);
            const matRes = await axios.get(`${API_BASE}/materials`);
            const mats = matRes.data.materials;
            if (!mats || mats.length === 0) {
              setApiError("Generation completed but no materials were returned. Try different parameters.");
            } else {
              setMaterials(mats);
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

  // Load description when material selected
  useEffect(() => {
    if (!selectedMaterial) return;
    const loadDescription = async () => {
      try {
        const response = await axios.post(`${API_BASE}/generate_description`, {
          formula: selectedMaterial.formula || selectedMaterial.reduced_formula,
          sys_name: selectedMaterial.crystal_system,
          sg_name: selectedMaterial.space_group_symbol
        });
        let desc = "";
        if (typeof response.data === 'string') desc = response.data;
        else if (response.data?.description) desc = response.data.description;
        else if (response.data?.content) desc = response.data.content;

        setSelectedMaterial(prev => prev ? ({ ...prev, description: desc || "No description available." }) : prev);
      } catch (error) {
        console.error("Error generating description:", error);
        setSelectedMaterial(prev => prev ? ({ ...prev, description: "Description unavailable (API Error)." }) : prev);
      }
    };
    loadDescription();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMaterial?.name]);

  // Load detailed data
  useEffect(() => {
    if (selectedMaterial?.name) {
      setDetailedData(null);
      fetch(`${API_BASE}/material/${selectedMaterial.name}`)
        .then(res => res.json())
        .then(data => setDetailedData(data))
        .catch(err => console.error("Failed to fetch detailed data:", err));
    } else {
      setDetailedData(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMaterial?.name]);

  return (
    <Layout>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-grid-pattern opacity-20" />
        <div className="container relative mx-auto px-6 py-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-3xl"
          >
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
                        <h3 className="gm-model-name">{model.label}</h3>
                        <div className="gm-model-arrow">→</div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="gm-model-input-view">
                  <button className="gm-btn-back-model" onClick={() => { setSelectedModelId(null); setModelParams({}); setMaterials([]); setFieldErrors({}); setApiError(null); }}>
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
                            type={input.type}
                            step={input.step}
                            className={`gm-param-input${fieldErrors[input.name] ? ' gm-param-input--error' : ''}`}
                            placeholder={input.placeholder}
                            value={modelParams[input.name] || ""}
                            onChange={(e) => handleParamChange(e, input.name)}
                          />
                          {fieldErrors[input.name] && (
                            <span className="gm-field-error">⚠ {fieldErrors[input.name]}</span>
                          )}
                        </div>
                      ))}
                      <div className="gm-input-group">
                        <label className="gm-input-label">Number of Materials</label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          className="gm-param-input"
                          value={numMaterials}
                          onChange={(e) => setNumMaterials(parseInt(e.target.value))}
                        />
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
                    <div className="gm-console-body">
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
              <table className="gm-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Formula</th>
                    <th>Elements</th>
                    <th>Crystal System</th>
                    <th>Space Group</th>
                    <th>Elemental Fraction</th>
                    <th>Avg. Electronegativity</th>
                    <th>Valence Electrons</th>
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
                      <td className="gm-col-number">
                        {m.average_electronegativity != null && !isNaN(m.average_electronegativity)
                          ? Number(m.average_electronegativity).toFixed(3) : "-"}
                      </td>
                      <td className="gm-col-number">{m.valence_electron_count ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Detail View */}
          {selectedMaterial && (
            <div className="gm-detail-view">
              <button onClick={() => setSelectedMaterial(null)} className="gm-btn-back">
                ← Back to Collection
              </button>

              <div className="gm-split-layout">
                {/* LEFT: 3D Viewer + Description */}
                <div className="gm-viewer-panel">
                  <h2 className="gm-material-title">{selectedMaterial.formula || selectedMaterial.name}</h2>
                  <CrystalViewer materialName={selectedMaterial.name} />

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

                {/* RIGHT: Properties */}
                <div className="gm-info-panel">
                  <h3 className="gm-info-title">Material Properties</h3>

                  {/* Basic Info */}
                  <div className="gm-section" style={{ marginTop: 0 }}>
                    <div className="gm-property-row">
                      <span className="gm-property-label">Formula</span>
                      <span>{detailedData?.formula || selectedMaterial?.formula || "Loading..."}</span>
                    </div>
                    <div className="gm-property-row">
                      <span className="gm-property-label">Chemical System</span>
                      <span>{detailedData?.section_chemistry?.chemical_system || "Loading..."}</span>
                    </div>
                  </div>

                  {/* DFT Properties */}
                  <div className="gm-section">
                    <h4 className="gm-section-header">⚡ DFT Properties (CHGNet)</h4>
                    {!detailedData ? (
                      <div>
                        {[...Array(5)].map((_, i) => (
                          <div key={i} className="gm-property-row">
                            <span className="gm-property-label" style={{ background: '#e5e7eb', borderRadius: 4, color: 'transparent', minWidth: 100 }}>—</span>
                            <span style={{ background: '#e5e7eb', borderRadius: 4, color: 'transparent', minWidth: 80 }}>—</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <>
                        <div className="gm-property-row"><span className="gm-property-label">Total Energy</span><span>{detailedData?.section_dft?.total_energy || "N/A"}</span></div>
                        <div className="gm-property-row"><span className="gm-property-label">Formation Energy</span><span>{detailedData?.section_dft?.formation_energy || "N/A"}</span></div>
                        <div className="gm-property-row"><span className="gm-property-label">Max Force</span><span>{detailedData?.section_dft?.max_force || "N/A"}</span></div>
                        <div className="gm-property-row"><span className="gm-property-label">Max Stress</span><span>{detailedData?.section_dft?.max_stress || "N/A"}</span></div>
                        <div className="gm-property-row">
                          <span className="gm-property-label">Stability</span>
                          <span style={{ fontWeight: 600, color: detailedData?.section_dft?.is_stable === true ? "#16a34a" : detailedData?.section_dft?.is_stable === false ? "#dc2626" : "#6b7280" }}>
                            {detailedData?.section_dft?.stability_label || "N/A"}
                            {detailedData?.section_dft?.is_stable === true && " ✓"}
                            {detailedData?.section_dft?.is_stable === false && " ✗"}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Structure & Lattice */}
                  <div className="gm-section">
                    <h4 className="gm-section-header">Structure & Lattice</h4>
                    <div className="gm-property-row"><span className="gm-property-label">Space Group</span><span>{detailedData?.space_group || selectedMaterial?.space_group_symbol || "N/A"}</span></div>
                    <div className="gm-property-row">
                      <span className="gm-property-label">Lattice Parameters</span>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                        <span>a={detailedData?.lattice?.a?.toFixed(2) || "-"} b={detailedData?.lattice?.b?.toFixed(2) || "-"} c={detailedData?.lattice?.c?.toFixed(2) || "-"} Å</span>
                        <span style={{ fontSize: '0.9em', color: 'hsla(0, 0%, 100%, 1.00)' }}>α={detailedData?.lattice?.alpha?.toFixed(1) || "-"}° β={detailedData?.lattice?.beta?.toFixed(1) || "-"}° γ={detailedData?.lattice?.gamma?.toFixed(1) || "-"}°</span>
                      </div>
                    </div>
                    <div className="gm-property-row"><span className="gm-property-label">Volume</span><span>{detailedData?.lattice?.volume ? `${detailedData.lattice.volume} Å³` : "N/A"}</span></div>
                    <div className="gm-property-row"><span className="gm-property-label">Density</span><span>{detailedData?.lattice?.density ? `${detailedData.lattice.density} g/cm³` : "N/A"}</span></div>
                  </div>

                  {/* Bonding & Geometry */}
                  <div className="gm-section">
                    <h4 className="gm-section-header">Bonding & Geometry</h4>
                    <div className="gm-property-row"><span className="gm-property-label">Bond Lengths</span><span>{detailedData?.section_geometry?.avg_bond_length || "N/A"}</span></div>
                    <div className="gm-property-row"><span className="gm-property-label">Nearest Neighbors</span><span>{detailedData?.section_geometry?.nearest_neighbors || "N/A"}</span></div>
                    <div className="gm-property-row"><span className="gm-property-label">Coordination</span><span>{detailedData?.section_geometry?.coordination || "N/A"}</span></div>
                  </div>

                  {/* Atomic Positions */}
                  <div className="gm-section">
                    <h4 className="gm-section-header">Atomic Positions</h4>
                    <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                      <table className="gm-atomic-table">
                        <thead>
                          <tr><th>Element</th><th>x (a)</th><th>y (b)</th><th>z (c)</th></tr>
                        </thead>
                        <tbody>
                          {(detailedData?.atomic_positions || []).map((atom: { element: string; x: number; y: number; z: number }, index: number) => (
                            <tr key={index}>
                              <td>{atom.element}</td>
                              <td>{atom.x?.toFixed(4)}</td>
                              <td>{atom.y?.toFixed(4)}</td>
                              <td>{atom.z?.toFixed(4)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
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
