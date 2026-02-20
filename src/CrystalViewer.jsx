import React, { useEffect, useRef, useState } from 'react';
import * as $3Dmol from '3dmol';

// Standard Jmol colors for common elements (extended as needed)
const ELEMENT_COLORS = {
    H: "#FFFFFF", He: "#D9FFFF", Li: "#CC80FF", Be: "#C2FF00", B: "#FFB5B5", C: "#909090", N: "#3050F8", O: "#FF0D0D",
    F: "#90E050", Ne: "#B3E3F5", Na: "#AB5CF2", Mg: "#8AFF00", Al: "#BFA6A6", Si: "#F0C8A0", P: "#FF8000", S: "#FFFF30",
    Cl: "#1FF01F", Ar: "#80D1E3", K: "#8F40D4", Ca: "#3DFF00", Sc: "#E6E6E6", Ti: "#BFC2C7", V: "#A6A6AB", Cr: "#8A99C7",
    Mn: "#9C7AC7", Fe: "#E06633", Co: "#F090A0", Ni: "#50D050", Cu: "#C88033", Zn: "#7D80B0", Ga: "#C28F8F", Ge: "#668F8F",
    As: "#BD80E3", Se: "#FFA100", Br: "#A62929", Kr: "#5CB8D1", Rb: "#702EB0", Sr: "#00FF00", Y: "#94FFFF", Zr: "#94E0E0",
    Nb: "#73C2C9", Mo: "#54B5B5", Tc: "#3B9E9E", Ru: "#248F8F", Rh: "#0A7D8C", Pd: "#006985", Ag: "#C0C0C0", Cd: "#FFD98F",
    In: "#A67573", Sn: "#668080", Sb: "#9E63B5", Te: "#D47A00", I: "#940094", Xe: "#429EB0", Cs: "#57178F", Ba: "#00C900",
    La: "#70D4FF", Ce: "#FFFFC7", Pr: "#D9FFC7", Nd: "#C7FFC7", Pm: "#A3FFC7", Sm: "#8FFFC7", Eu: "#61FFC7", Gd: "#45FFC7",
    Tb: "#30FFC7", Dy: "#1FFFC7", Ho: "#00FF9C", Er: "#00E675", Tm: "#00D452", Yb: "#00BF38", Lu: "#00AB24", Hf: "#4DC2FF",
    Ta: "#4DA6FF", W: "#2194D6", Re: "#267DAB", Os: "#266696", Ir: "#175487", Pt: "#D0D0E0", Au: "#FFD123", Hg: "#B8B8D0",
    Tl: "#A6544D", Pb: "#575961", Bi: "#9E4FB5", Po: "#AB5C00", At: "#754F45", Rn: "#428296", Fr: "#420066", Ra: "#007D00",
    Ac: "#70ABFA", Th: "#00BAFF", Pa: "#00A1FF", U: "#008FFF", Np: "#0080FF", Pu: "#006BFF", Am: "#545CF2", Cm: "#785CE3",
    Bk: "#8A4FE3", Cf: "#A136D4", Es: "#B31FD4", Fm: "#B31FBA", Md: "#B30DA6", No: "#BD0D87", Lr: "#C70066",
    Rf: "#CC0059", Db: "#D1004F", Sg: "#D90045", Bh: "#E00038", Hs: "#E6002E", Mt: "#EB0026"
};

const CrystalViewer = ({ materialName }) => {
    const viewerRef = useRef(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);
    const [legendItems, setLegendItems] = useState([]);

    useEffect(() => {
        if (!materialName || !viewerRef.current) return;

        const render3DModel = async () => {
            try {
                setLoading(true);
                setError(null);
                setLegendItems([]); // Reset legend

                // Use relative path if possible, or fallback to the provided IP
                const API_BASE = "http://172.168.14.28:8000";
                const url = `${API_BASE}/material_cif/${materialName}`;

                console.log(`[CrystalViewer] Fetching from: ${url}`);
                const response = await fetch(url);
                if (!response.ok) {
                    throw new Error(`Failed to fetch CIF: ${response.status}`);
                }
                const data = await response.json();

                if (data.error) throw new Error(data.error);
                if (!data.cif) throw new Error("No CIF data found");

                // Clear previous
                viewerRef.current.innerHTML = '';

                // Initialize Viewer
                const viewer = $3Dmol.createViewer(viewerRef.current, {
                    backgroundColor: 'white'
                });

                // Add Model
                const model = viewer.addModel(data.cif, "cif");

                // Create Supercell (2x2x2)
                viewer.replicateUnitCell(2, 2, 2);

                // Style the atoms
                viewer.setStyle({}, {
                    sphere: { scale: 0.3, colorscheme: 'Jmol' },
                    stick: { radius: 0.15, colorscheme: 'Jmol' }
                });

                // Add Unit Cell Box
                viewer.addUnitCell();

                // Center & Render
                viewer.zoomTo();
                viewer.render();

                // --- Generate Legend ---
                const atoms = model.selectedAtoms({});
                const uniqueElems = [...new Set(atoms.map(a => a.elem))];

                const legendData = uniqueElems.map(elem => ({
                    element: elem,
                    color: ELEMENT_COLORS[elem] || "#CCCCCC" // Fallback color
                }));

                setLegendItems(legendData);

            } catch (err) {
                console.error("[CrystalViewer] Error:", err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        render3DModel();

    }, [materialName]);

    return (
        <div className="crystal-viewer-wrapper" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>

            <div className="crystal-viewer-container" style={{
                width: '100%',
                height: '400px',
                position: 'relative',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                overflow: 'hidden',
                backgroundColor: 'white'
            }}>

                {/* Loading & Error States */}
                {loading && (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.8)', zIndex: 10 }}>
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                        <span style={{ marginLeft: '10px' }}>Loading 3D Model...</span>
                    </div>
                )}
                {error && (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444', zIndex: 10 }}>
                        Error: {error}
                    </div>
                )}

                {/* The 3D Canvas Container */}
                <div ref={viewerRef} style={{ width: '100%', height: '100%' }} />

                {/* Legend Overlay */}
                {!loading && !error && legendItems.length > 0 && (
                    <div style={{
                        position: 'absolute',
                        bottom: '10px',
                        left: '10px',
                        backgroundColor: 'rgba(255, 255, 255, 0.9)',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                        fontSize: '14px',
                        zIndex: 5
                    }}>
                        <div style={{ fontWeight: 'bold', marginBottom: '4px', fontSize: '12px', color: '#555' }}>Elements</div>
                        {legendItems.map(item => (
                            <div key={item.element} style={{ display: 'flex', alignItems: 'center', marginBottom: '2px' }}>
                                <div style={{
                                    width: '12px',
                                    height: '12px',
                                    borderRadius: '50%',
                                    backgroundColor: item.color,
                                    marginRight: '8px',
                                    border: '1px solid rgba(0,0,0,0.1)'
                                }} />
                                <span>{item.element}</span>
                            </div>
                        ))}
                    </div>
                )}

            </div>

            <div style={{ fontSize: '12px', color: '#6b7280', textAlign: 'center' }}>
                <span style={{ marginRight: '15px' }}>🖱️ Left Click: Rotate</span>
                <span style={{ marginRight: '15px' }}>🖱️ Scroll: Zoom</span>
                <span>🖱️ Right Click: Pan</span>
            </div>
        </div>
    );
};

export default CrystalViewer;
