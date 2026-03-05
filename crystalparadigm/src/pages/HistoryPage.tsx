import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { History, ChevronDown, ChevronRight, Clock, Atom, FlaskConical } from "lucide-react";
import axios from "axios";
import Layout from "@/components/Layout";
import CrystalViewer from "@/components/CrystalViewer";
// NOTE: I am importing HistoryMaterial and HistoryEntry from AuthContext directly
// since useAuth doesn't expose them itself, they are exported interfaces from that file
import { useAuth, HistoryEntry, HistoryMaterial } from "@/contexts/AuthContext";
import "./HistoryPage.css";

const API_BASE = "http://172.168.14.28:8000";

function fmtDate(iso: string) {
    return new Date(iso).toLocaleString("en-GB", {
        day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit"
    });
}

function formatVector(v: any) {
    if (!v || typeof v !== 'object') return "-";
    return Object.entries(v)
        .map(([el, val]) => `${el}: ${Number(val).toFixed(2)}`)
        .join(", ");
}

function paramsLabel(params: Record<string, string | number>) {
    const skip = ["model_name"];
    return Object.entries(params)
        .filter(([k]) => !skip.includes(k))
        .map(([k, v]) => {
            if (k === "batch_size") return `Number of Materials: ${v}`;
            if (k === "guidance_factor") return `Guidance Factor: ${v}`;
            const label = k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
            // Add units to specific properties
            if (k === "bulk_modulus") return `Bulk Modulus: ${v}`;
            if (k === "band_gap") return `Band Gap: ${v}`;
            if (k === "formation_energy_per_atom") return `Formation Energy: ${v}`;
            return `${label}: ${v}`;
        })
        .join("  ~  ");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MaterialDetail = Record<string, any>;

export default function HistoryPage() {
    const { user, token, refreshHistory } = useAuth();
    const [expanded, setExpanded] = useState<Record<string, boolean>>({});
    const [selectedMat, setSelectedMat] = useState<{ mat: HistoryMaterial; entry: HistoryEntry } | null>(null);
    const [detail, setDetail] = useState<MaterialDetail | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState<string | null>(null);

    useEffect(() => { refreshHistory(); }, []);

    const history: HistoryEntry[] = user?.history || [];

    const toggleEntry = (jobId: string) => {
        setExpanded(prev => ({ ...prev, [jobId]: !prev[jobId] }));
    };

    const openMaterial = async (mat: HistoryMaterial, entry: HistoryEntry) => {
        setSelectedMat({ mat, entry });
        setDetail(null);
        setDetailError(null);
        setDetailLoading(true);
        try {
            // Try job-specific route first, fallback to name search
            const res = await axios.get(`${API_BASE}/material/${entry.job_id}/${mat.name}`)
                .catch(() => axios.get(`${API_BASE}/material_by_name/${mat.name}`));

            if (res.data?.error) {
                setDetailError(res.data.error);
                setDetail(null);
            } else {
                setDetail(res.data);
                setDetailError(null);
            }
        } catch (err: any) {
            setDetailError(err.response?.data?.error || "Failed to load material details.");
            setDetail(null);
        } finally {
            setDetailLoading(false);
        }
    };

    return (
        <Layout>
            <section className="history-hero">
                <div className="container mx-auto px-6 py-14">
                    <div className="history-hero-inner">
                        <div className="history-icon-ring"><History size={22} /></div>
                        <div>
                            <h1 className="history-title">Generation History</h1>
                            <p className="history-subtitle">All your past material generation sessions</p>
                        </div>
                    </div>
                </div>
            </section>

            <section className="container mx-auto px-6 py-10">
                {history.length === 0 ? (
                    <div className="history-empty">
                        <FlaskConical size={40} className="history-empty-icon" />
                        <p>No generation history yet.</p>
                        <span>Generate some materials to see them here!</span>
                    </div>
                ) : (
                    <div className="history-list">
                        {history.map((entry) => (
                            <motion.div
                                key={entry.job_id}
                                className="history-entry"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                            >
                                {/* Entry Header */}
                                <button
                                    className="history-entry-header"
                                    onClick={() => toggleEntry(entry.job_id)}
                                >
                                    <div className="history-entry-left">
                                        <div className="history-entry-model">{entry.model_label}</div>
                                        <div className="history-entry-meta">
                                            <Clock size={12} />
                                            {fmtDate(entry.created_at)}
                                            <span className="history-sep">·</span>
                                            <span>{entry.params.batch_size ?? "?"} materials requested</span>
                                        </div>
                                        {entry.params && (
                                            <div className="history-entry-params">{paramsLabel(entry.params)}</div>
                                        )}
                                    </div>
                                    <div className="history-entry-right">
                                        <span className="history-entry-count">
                                            {entry.materials.length > 0
                                                ? `${entry.materials.length} materials`
                                                : "No results"}
                                        </span>
                                        {expanded[entry.job_id]
                                            ? <ChevronDown size={16} />
                                            : <ChevronRight size={16} />
                                        }
                                    </div>
                                </button>

                                {/* Material chips */}
                                <AnimatePresence>
                                    {expanded[entry.job_id] && (
                                        <motion.div
                                            className="history-materials"
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: "auto", opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.22 }}
                                        >
                                            {entry.materials.length === 0 ? (
                                                <span className="history-no-mats">No materials saved for this run.</span>
                                            ) : (
                                                <div className="history-table-wrapper">
                                                    <table className="history-table">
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
                                                            {entry.materials.map((m, i) => (
                                                                <tr key={i} onClick={() => openMaterial(m, entry)}>
                                                                    <td className="history-col-formula">{String(m.name)}</td>
                                                                    <td>{String(m.formula || m.reduced_formula || "N/A")}</td>
                                                                    <td className="history-col-number">{String(m.number_of_elements || "-")}</td>
                                                                    <td>{String(m.crystal_system || "-")}</td>
                                                                    <td>{String(m.space_group_symbol || "")}{m.space_group_number ? ` (${m.space_group_number})` : ""}</td>
                                                                    <td>{formatVector(m.elemental_fraction_vector)}</td>
                                                                    <td className="history-col-number">{m.avg_electronegativity ? Number(m.avg_electronegativity).toFixed(3) : "-"}</td>
                                                                    <td className="history-col-number">{String(m.valence_electrons || "-")}</td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </motion.div>
                        ))}
                    </div>
                )}
            </section>

            {/* Material Detail Overlay */}
            <AnimatePresence>
                {selectedMat && (
                    <>
                        <motion.div
                            className="hist-overlay-backdrop"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setSelectedMat(null)}
                        />
                        <motion.div
                            className="hist-overlay"
                            initial={{ opacity: 0, y: 30 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 30 }}
                            transition={{ type: "spring", stiffness: 340, damping: 28 }}
                        >
                            <div className="hist-overlay-header">
                                <div>
                                    <h2 className="hist-overlay-title">
                                        {selectedMat.mat.formula || selectedMat.mat.name}
                                    </h2>
                                    <p className="hist-overlay-sub">from: {selectedMat.entry.model_label}</p>
                                </div>
                                <button className="hist-overlay-close" onClick={() => setSelectedMat(null)}>✕</button>
                            </div>

                            <div className="hist-overlay-body">
                                {/* 3D Viewer */}
                                <div className="hist-overlay-viewer">
                                    <CrystalViewer materialName={selectedMat.mat.name} jobId={selectedMat.entry.job_id} token={token} />
                                </div>

                                {/* Properties */}
                                <div className="hist-overlay-props">
                                    {detailLoading ? (
                                        <div className="hist-loading">
                                            {[...Array(6)].map((_, i) => (
                                                <div key={i} className="hist-skeleton" />
                                            ))}
                                        </div>
                                    ) : detail ? (
                                        <>
                                            <h3 className="hist-props-title">Material Properties</h3>
                                            <div className="hist-prop-row"><span>Formula</span><span>{detail.formula}</span></div>
                                            <div className="hist-prop-row"><span>Crystal System</span><span>{detail.crystal_system}</span></div>
                                            <div className="hist-prop-row"><span>Space Group</span><span>{detail.space_group}</span></div>
                                            {detail.lattice && (
                                                <>
                                                    <div className="hist-prop-row">
                                                        <span>Lattice (Å)</span>
                                                        <span>a={detail.lattice.a} b={detail.lattice.b} c={detail.lattice.c}</span>
                                                    </div>
                                                    <div className="hist-prop-row">
                                                        <span>Angles</span>
                                                        <span>α={detail.lattice.alpha}° β={detail.lattice.beta}° γ={detail.lattice.gamma}°</span>
                                                    </div>
                                                    <div className="hist-prop-row"><span>Volume</span><span>{detail.lattice.volume} Å³</span></div>
                                                    <div className="hist-prop-row"><span>Density</span><span>{detail.lattice.density} g/cm³</span></div>
                                                </>
                                            )}
                                            {detail.section_dft && (
                                                <>
                                                    <div className="hist-section-header">⚡ DFT Properties</div>
                                                    <div className="hist-prop-row"><span>Total Energy</span><span>{detail.section_dft.total_energy}</span></div>
                                                    <div className="hist-prop-row"><span>Formation Energy</span><span>{detail.section_dft.formation_energy}</span></div>
                                                    <div className="hist-prop-row">
                                                        <span>Stability</span>
                                                        <span style={{ color: detail.section_dft.is_stable === true ? "#22c55e" : detail.section_dft.is_stable === false ? "#ef4444" : "#9ca3af", fontWeight: 600 }}>
                                                            {detail.section_dft.stability_label}
                                                            {detail.section_dft.is_stable === true && " ✓"}
                                                            {detail.section_dft.is_stable === false && " ✗"}
                                                        </span>
                                                    </div>
                                                </>
                                            )}
                                            {detail.section_geometry && (
                                                <>
                                                    <div className="hist-section-header">Bonding</div>
                                                    <div className="hist-prop-row"><span>Bond Length</span><span>{detail.section_geometry.avg_bond_length}</span></div>
                                                    <div className="hist-prop-row"><span>Coordination</span><span>{detail.section_geometry.coordination}</span></div>
                                                </>
                                            )}
                                        </>
                                    ) : (
                                        <div className="hist-no-detail">
                                            <p className="hist-error-msg">{detailError || "Detailed data unavailable"}</p>
                                            <p className="hist-error-hint">
                                                The original job data may have been cleaned or moved.<br />
                                                Re-generate the material to see full properties.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </Layout>
    );
}
