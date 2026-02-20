import React, { useState, useEffect } from "react";
import axios from "axios";
import "./GenerateMaterials.css";
import CrystalViewer from "./CrystalViewer";

const API_BASE = "http://172.168.14.28:8000";

function normalizeChemicalSystem(input) {
  if (!input) return input;

  // Split by hyphen, format each part, and join back together
  return input.split('-').map(element => {
    if (element.length === 0) return "";
    return element.charAt(0).toUpperCase() + element.slice(1).toLowerCase();
  }).join('-');
}

const MODELS = [
  {
    id: "chemical_system",
    label: "Chemical System",
    icon: "🧪",
    description: "Fine-tuned model conditioned on chemical system",
    inputs: [
      { name: "chemical_system", label: "Chemical System", placeholder: "Eg: Li-O", type: "text" }
    ]
  },
  {
    id: "space_group",
    label: "Space Group",
    icon: "🧊",
    description: "Fine-tuned model conditioned on space group",
    inputs: [
      { name: "space_group", label: "Space Group", placeholder: "Eg: 225", type: "number" }
    ]
  },
  {
    id: "dft_mag_density",
    label: "Magnetic Density (DFT)",
    icon: "🧲",
    description: "Fine-tuned model conditioned on magnetic density from DFT",
    inputs: [
      { name: "mag_density", label: "Magnetic Density", placeholder: "Eg: 0.15", type: "number", step: "0.01" }
    ]
  },
  {
    id: "dft_band_gap",
    label: "Band Gap (DFT)",
    icon: "⚡",
    description: "Fine-tuned model conditioned on band gap from DFT",
    inputs: [
      { name: "band_gap", label: "Band Gap (eV)", placeholder: "Eg: 1.5", type: "number", step: "0.1" }
    ]
  },
  {
    id: "ml_bulk_modulus",
    label: "Bulk Modulus (ML)",
    icon: "💎",
    description: "Fine-tuned model conditioned on bulk modulus from ML predictor",
    inputs: [
      { name: "bulk_modulus", label: "Bulk Modulus (GPa)", placeholder: "Eg: 150", type: "number", step: "1" }
    ]
  },
  {
    id: "dft_mag_density_hhi_score",
    label: "Magnetic Density & HHI",
    icon: "⚖️",
    description: "Fine-tuned model jointly conditioned on magnetic density from DFT and HHI score",
    inputs: [
      { name: "mag_density", label: "Magnetic Density", placeholder: "Eg: 0.15", type: "number", step: "0.01" },
      { name: "hhi_score", label: "HHI Score", placeholder: "Eg: 0.1", type: "number", step: "0.01" }
    ]
  },
  {
    id: "chemical_system_energy_above_hull",
    label: "Chemical System & Energy",
    icon: "🔋",
    description: "Fine-tuned model jointly conditioned on chemical system and energy above hull from DFT",
    inputs: [
      { name: "chemical_system", label: "Chemical System", placeholder: "Eg: Li-O", type: "text" },
      { name: "energy_above_hull", label: "Energy Above Hull (eV/atom)", placeholder: "Eg: 0.05", type: "number", step: "0.01" }
    ]
  }
];

export default function GenerateMaterials() {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [materials, setMaterials] = useState([]);

  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [detailedData, setDetailedData] = useState(null);

  // Model Selection State
  const [selectedModelId, setSelectedModelId] = useState(null);
  const [modelParams, setModelParams] = useState({});
  const [numMaterials, setNumMaterials] = useState(1); // Default to 1

  const handleModelChange = (modelId) => {
    setSelectedModelId(modelId);
    setModelParams({}); // Reset params on model change
    setNumMaterials(1); // Reset number of materials
    setMaterials([]); // Clear previous results
  };

  const handleParamChange = (e, paramName) => {
    setModelParams({
      ...modelParams,
      [paramName]: e.target.value
    });
  };

  const selectedModel = MODELS.find(m => m.id === selectedModelId);

  const handleGenerate = async () => {
    if (loading) return;

    // Basic validation
    if (selectedModel) {
      const missingParams = selectedModel.inputs.filter(input => !modelParams[input.name]);
      if (missingParams.length > 0) {
        alert(`Please fill in all required fields: ${missingParams.map(p => p.label).join(", ")}`);
        return;
      }
    }

    setLoading(true);
    setProgress(0);
    setMaterials([]);
    setSelectedMaterial(null);

    // Normalize parameters
    const params = { ...modelParams };
    if (params.chemical_system) {
      params.chemical_system = normalizeChemicalSystem(params.chemical_system);
    }

    try {
      await axios.post(`${API_BASE}/generate`, {
        model_name: selectedModelId,
        batch_size: parseInt(numMaterials, 10),
        ...params
      });

      const interval = setInterval(async () => {
        try {
          const res = await axios.get(`${API_BASE}/status`);
          setProgress(res.data.progress);

          if (!res.data.running) {
            clearInterval(interval);

            const matRes = await axios.get(`${API_BASE}/materials`);
            setMaterials(matRes.data.materials);

            setLoading(false);
          }
        } catch (err) {
          console.error("Error polling status:", err);
          clearInterval(interval);
          setLoading(false); // recover from error
        }
      }, 3000);
    } catch (error) {
      console.error("Error starting generation:", error);
      setLoading(false);
    }
  };

  const loadMaterialDetails = (material) => {
    setSelectedMaterial(material);
  };

  const goBack = () => {
    setSelectedMaterial(null);
  };

  const goBackToModels = () => {
    setSelectedModelId(null);
    setModelParams({});
    setMaterials([]); // Clear previous results
  };

  useEffect(() => {
    if (!selectedMaterial) return;

    const loadDescription = async () => {

      try {
        const response = await axios.post(`${API_BASE}/generate_description`, {
          formula: selectedMaterial.formula || selectedMaterial.reduced_formula,
          sys_name: selectedMaterial.crystal_system,
          sg_name: selectedMaterial.space_group_symbol
        });

        // Debug response
        console.log("Description API Response:", response.data);

        let desc = "";

        // Handle different response formats
        if (typeof response.data === 'string') {
          desc = response.data;
        } else if (response.data && response.data.description) {
          desc = response.data.description;
        } else if (response.data && response.data.content) {
          // Sometimes LLM responses are wrapped in content
          desc = response.data.content;
        }

        if (desc) {
          setSelectedMaterial(prev => ({
            ...prev,
            description: desc
          }));
        } else {
          // If response is valid but empty, mark as unavailable to stop loading
          console.warn("Empty description received");
          setSelectedMaterial(prev => ({
            ...prev,
            description: "No description available."
          }));
        }
      } catch (error) {
        console.error("Error generating description:", error);

        let errorMsg = "Description unavailable (API Error).";

        if (error.response) {
          // Server responded with a status code outside 2xx
          errorMsg = `API Error: ${error.response.status} ${error.response.statusText}`;
          if (error.response.data && error.response.data.detail) {
            // FastAPI detail messages
            const detail = error.response.data.detail;
            if (Array.isArray(detail)) {
              errorMsg += ` - ${detail.map(d => d.msg).join(", ")}`;
            } else {
              errorMsg += ` - ${String(detail)}`;
            }
          }
        } else if (error.request) {
          // Request made but no response
          errorMsg = "Network Error: No response from server.";
        } else {
          errorMsg = `Error: ${error.message}`;
        }

        setSelectedMaterial(prev => ({
          ...prev,
          description: errorMsg
        }));
      }
    };

    loadDescription();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMaterial?.name]);

  useEffect(() => {
    if (selectedMaterial && selectedMaterial.name) {
      setDetailedData(null); // Clear stale data while loading
      fetch(`http://172.168.14.28:8000/material/${selectedMaterial.name}`)
        .then(res => res.json())
        .then(data => {
          console.log("Detailed data fetched:", data);
          setDetailedData(data);
        })
        .catch(err => console.error("Failed to fetch detailed data:", err));
    } else {
      setDetailedData(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMaterial?.name]);

  // Helper to safely format array/vector data
  const formatVector = (vec) => {
    if (!vec) return "N/A";
    if (Array.isArray(vec)) return vec.map(n => typeof n === 'number' ? n.toFixed(2) : String(n)).join(", ");
    if (typeof vec === 'object') {
      // Handle dictionary-style vectors or empty objects
      const entries = Object.entries(vec);
      if (entries.length === 0) return "N/A"; // Handle empty object case
      return entries.map(([k, v]) => `${k}: ${typeof v === 'number' ? v.toFixed(2) : v}`).join(", ");
    }
    return String(vec);
  };
  console.log("Selected Material Data:", JSON.stringify(selectedMaterial, null, 2));
  return (
    <div className="mattergen-container">
      <h1 className="header-title">MatterGen Material Generator</h1>

      {!selectedMaterial && (
        <div className="generator-section">

          {/* Model Selection UI */}
          {!selectedModelId ? (
            <div className="model-selection-view">
              <h2 className="section-subtitle">Select a Fine-Tuned Model</h2>
              <div className="model-grid">
                {MODELS.map(model => (
                  <div
                    key={model.id}
                    className="model-card"
                    onClick={() => handleModelChange(model.id)}
                  >
                    <h3 className="model-name">{model.label}</h3>
                    <div className="model-arrow">→</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="model-input-view">
              <button className="btn-back-model" onClick={goBackToModels}>
                ← Back to Models
              </button>

              <div className="params-container">
                <p className="generation-hint">
                  Materials are generating based on <span className="highlight-text">{selectedModel.label}</span>...
                </p>
                <div className="inputs-grid">
                  {selectedModel.inputs.map(input => (
                    <div key={input.name} className="input-group">
                      <label className="input-label">{input.label}</label>
                      <input
                        type={input.type}
                        step={input.step}
                        className="param-input"
                        placeholder={input.placeholder}
                        value={modelParams[input.name] || ""}
                        onChange={(e) => handleParamChange(e, input.name)}
                      />
                    </div>
                  ))}

                  {/* Number of Materials Input */}
                  <div className="input-group">
                    <label className="input-label">Number of Materials</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      className="param-input"
                      value={numMaterials}
                      onChange={(e) => setNumMaterials(e.target.value)}
                    />
                  </div>
                </div>

                <div className="generate-actions">
                  <button
                    className="btn-generate"
                    onClick={handleGenerate}
                    disabled={loading}
                  >
                    {loading ? "Generating Materials..." : "Generate New Materials"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {loading && (
            <div className="progress-container">
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="progress-text">{progress}% Completed</div>
            </div>
          )}
        </div>
      )}

      {/* MATERIAL TABLE VIEW */}
      {!selectedMaterial && materials.length > 0 && (
        <div className="materials-table-container">
          <table className="materials-table">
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
                <tr key={i} onClick={() => loadMaterialDetails(m)}>
                  <td className="col-formula">{String(m.name)}</td>
                  <td>{String(m.formula || m.reduced_formula || "N/A")}</td>
                  <td className="col-number">{String(m.number_of_elements || "-")}</td>
                  <td>{String(m.crystal_system || "-")}</td>
                  <td>
                    {String(m.space_group_symbol || "")}
                    {m.space_group_number ? ` (${m.space_group_number})` : ""}
                  </td>
                  <td>{formatVector(m.elemental_fraction_vector)}</td>
                  <td className="col-number">
                    {m.average_electronegativity != null && !isNaN(m.average_electronegativity)
                      ? Number(m.average_electronegativity).toFixed(3)
                      : "-"}
                  </td>
                  <td className="col-number">{m.valence_electron_count != null ? m.valence_electron_count : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* DETAIL VIEW */}
      {selectedMaterial && (
        <div className="detail-view">
          <button onClick={goBack} className="btn-back">
            <span>←</span> Back to Collection
          </button>

          <div className="split-layout">

            {/* LEFT PANEL: 3D Viewer */}
            <div className="viewer-panel">
              <h2 className="material-title">{selectedMaterial.formula || selectedMaterial.name}</h2>
              <CrystalViewer materialName={selectedMaterial.name} />

              {/* Material Description Section */}
              <div className="bg-blue-50 p-4 rounded-lg mt-6 border border-blue-100">
                <div className="flex items-center mb-2">
                  <span className="text-blue-500 mr-2 text-xl">ℹ️</span>
                  <h3 className="text-lg font-semibold text-gray-800">Material Description</h3>
                </div>

                <div className="text-gray-700 leading-relaxed">
                  {/* LOGIC START: Check if data is loading or if description exists */}

                  {!selectedMaterial ? (
                    <p className="text-gray-500 italic">Select a material to view details.</p>
                  ) : selectedMaterial.description ? (
                    // ✅ DISPLAY THE REAL DESCRIPTION HERE
                    <p>{selectedMaterial.description}</p>
                  ) : (
                    // ⏳ DISPLAY LOADING STATE (Pulse Animation)
                    <div className="animate-pulse space-y-2">
                      <div className="h-4 bg-blue-200 rounded w-3/4"></div>
                      <div className="h-4 bg-blue-200 rounded w-full"></div>
                      <div className="h-4 bg-blue-200 rounded w-5/6"></div>
                    </div>
                  )}

                  {/* LOGIC END */}
                </div>
              </div>
            </div>

            {/* RIGHT PANEL: Properties */}
            {/* RIGHT PANEL: Properties */}
            <div className="info-panel">
              <h3 className="info-title">Material Properties</h3>

              {/* 1. Basic Info */}
              <div className="sites-section" style={{ marginTop: 0 }}>
                <div className="property-row">
                  <span className="property-label">Formula</span>
                  <span>{detailedData?.formula || selectedMaterial?.formula || "Loading..."}</span>
                </div>
                <div className="property-row">
                  <span className="property-label">Chemical System</span>
                  <span>{detailedData?.section_chemistry?.chemical_system || "Loading..."}</span>
                </div>
              </div>

              {/* 2. DFT Properties (CHGNet) */}
              <div className="sites-section">
                <h4 className="sites-header">⚡ DFT Properties (CHGNet)</h4>
                {!detailedData ? (
                  <div className="animate-pulse" style={{ padding: '8px 0' }}>
                    {[...Array(5)].map((_, i) => (
                      <div key={i} className="property-row">
                        <span className="property-label" style={{ background: '#e5e7eb', borderRadius: 4, color: 'transparent', minWidth: 100 }}>—</span>
                        <span style={{ background: '#e5e7eb', borderRadius: 4, color: 'transparent', minWidth: 80 }}>—</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="property-row">
                      <span className="property-label">Total Energy</span>
                      <span>{detailedData?.section_dft?.total_energy || "N/A"}</span>
                    </div>
                    <div className="property-row">
                      <span className="property-label">Formation Energy</span>
                      <span>{detailedData?.section_dft?.formation_energy || "N/A"}</span>
                    </div>
                    <div className="property-row">
                      <span className="property-label">Max Force</span>
                      <span>{detailedData?.section_dft?.max_force || "N/A"}</span>
                    </div>
                    <div className="property-row">
                      <span className="property-label">Max Stress</span>
                      <span>{detailedData?.section_dft?.max_stress || "N/A"}</span>
                    </div>
                    <div className="property-row">
                      <span className="property-label">Stability</span>
                      <span
                        style={{
                          fontWeight: 600,
                          color:
                            detailedData?.section_dft?.is_stable === true
                              ? "#16a34a"
                              : detailedData?.section_dft?.is_stable === false
                                ? "#dc2626"
                                : "#6b7280"
                        }}
                      >
                        {detailedData?.section_dft?.stability_label || "N/A"}
                        {detailedData?.section_dft?.is_stable === true && " ✓"}
                        {detailedData?.section_dft?.is_stable === false && " ✗"}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* 3. Structure & Lattice */}
              <div className="sites-section">
                <h4 className="sites-header">Structure & Lattice</h4>
                <div className="property-row">
                  <span className="property-label">Space Group</span>
                  <span>{detailedData?.space_group || selectedMaterial?.space_group_symbol || "N/A"}</span>
                </div>
                <div className="property-row">
                  <span className="property-label">Lattice Parameters</span>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                    <span>
                      a={detailedData?.lattice?.a?.toFixed(2) || "-"} b={detailedData?.lattice?.b?.toFixed(2) || "-"} c={detailedData?.lattice?.c?.toFixed(2) || "-"} Å
                    </span>
                    <span style={{ fontSize: '0.9em', color: '#666' }}>
                      α={detailedData?.lattice?.alpha?.toFixed(1) || "-"}° β={detailedData?.lattice?.beta?.toFixed(1) || "-"}° γ={detailedData?.lattice?.gamma?.toFixed(1) || "-"}°
                    </span>
                  </div>
                </div>
                <div className="property-row">
                  <span className="property-label">Volume</span>
                  <span>{detailedData?.lattice?.volume ? `${detailedData.lattice.volume} Å³` : "N/A"}</span>
                </div>
                <div className="property-row">
                  <span className="property-label">Density</span>
                  <span>{detailedData?.lattice?.density ? `${detailedData.lattice.density} g/cm³` : "N/A"}</span>
                </div>
              </div>

              {/* 4. Bonding & Geometry */}
              <div className="sites-section">
                <h4 className="sites-header">Bonding & Geometry</h4>
                <div className="property-row">
                  <span className="property-label">Bond Lengths</span>
                  <span>{detailedData?.section_geometry?.avg_bond_length || "N/A"}</span>
                </div>
                <div className="property-row">
                  <span className="property-label">Nearest Neighbors</span>
                  <span>{detailedData?.section_geometry?.nearest_neighbors || "N/A"}</span>
                </div>
                <div className="property-row">
                  <span className="property-label">Coordination</span>
                  <span>{detailedData?.section_geometry?.coordination || "N/A"}</span>
                </div>
              </div>

              {/* 5. Atomic Positions */}
              <div className="sites-section">
                <h4 className="sites-header">Atomic Positions</h4>
                <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                  <table className="atomic-table">
                    <thead>
                      <tr>
                        <th>Element</th>
                        <th>x (a)</th>
                        <th>y (b)</th>
                        <th>z (c)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detailedData?.atomic_positions || []).map((atom, index) => (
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
  );
}