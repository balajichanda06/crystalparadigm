import { Battery } from "lucide-react";
import DomainPageLayout from "@/components/DomainPageLayout";

const BatteriesPage = () => (
  <DomainPageLayout
    icon={<Battery className="h-10 w-10" />}
    title="Batteries"
    subtitle="Electrochemical energy storage systems are foundational to the energy transition. We apply AI to discover next-generation electrode, electrolyte, and interface materials."
    videoId="4-1psMHSpKs"
    sections={[
      {
        title: "How Batteries Work",
        content: (
          <>
            <p>A battery converts chemical energy into electrical energy through electrochemical reactions. It consists of three core components: an anode (negative electrode), a cathode (positive electrode), and an electrolyte that facilitates ion transport between them.</p>
            <p>During discharge, oxidation at the anode releases electrons that flow through an external circuit to the cathode, where reduction occurs. The electrolyte conducts ions internally to maintain charge balance. The voltage and capacity of a battery depend on the chemical potential difference between electrode materials.</p>
            <p>Key performance metrics include energy density (Wh/kg), power density (W/kg), cycle life, coulombic efficiency, and rate capability — all of which are deeply tied to the materials used.</p>
          </>
        ),
      },
      {
        title: "Materials Used in Modern Batteries",
        content: (
          <>
            <p><strong className="text-foreground">Lithium-ion batteries</strong> dominate current technology. Common cathode chemistries include NMC (Nickel-Manganese-Cobalt), LFP (Lithium Iron Phosphate), and LCO (Lithium Cobalt Oxide). Graphite remains the standard anode material, though silicon-based anodes are gaining traction due to 10x higher theoretical capacity.</p>
            <p><strong className="text-foreground">Solid-state batteries</strong> replace liquid electrolytes with solid ceramic or polymer electrolytes (e.g., LLZO, LGPS, PEO), potentially enabling lithium metal anodes and significantly higher energy densities.</p>
            <p><strong className="text-foreground">Sodium-ion batteries</strong> offer a cost-effective alternative using abundant sodium. Prussian blue analogues and hard carbon are key materials being investigated.</p>
            <p>Material selection involves complex tradeoffs between cost, stability, safety, ionic/electronic conductivity, and scalability of synthesis.</p>
          </>
        ),
      },
      {
        title: "Key Material Properties",
        content: (
          <ul className="grid gap-2 sm:grid-cols-2">
            {["Ionic conductivity", "Electronic conductivity", "Structural stability", "Cycle life", "Thermal stability", "Voltage window", "Energy density", "Diffusion kinetics"].map((p) => (
              <li key={p} className="flex items-center gap-2 rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-secondary-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" /> {p}
              </li>
            ))}
          </ul>
        ),
      },
      {
        title: "Current Challenges",
        content: (
          <>
            <p>Despite significant progress, critical challenges remain: <strong className="text-foreground">dendrite formation</strong> in lithium metal anodes causes short circuits; <strong className="text-foreground">capacity fading</strong> from SEI growth and structural degradation limits cycle life; <strong className="text-foreground">raw material scarcity</strong> for cobalt and lithium raises supply chain concerns.</p>
            <p>Thermal runaway and safety issues persist, particularly in high-energy-density configurations. Manufacturing scalability for advanced materials like silicon anodes and solid electrolytes remains a significant hurdle.</p>
          </>
        ),
      },
      {
        title: "Scope for Innovation",
        content: (
          <>
            <p>Breakthrough opportunities exist across the battery stack: solid-state electrolytes with room-temperature ionic conductivity &gt;1 mS/cm, silicon-dominant anodes with stable SEI formation, high-voltage cathode materials operating above 4.5V, and sodium-ion chemistries that match Li-ion performance at lower cost.</p>
            <p>AI-designed electrode materials can explore vast compositional spaces to identify candidates that balance all key properties simultaneously — a task practically impossible through traditional Edisonian approaches.</p>
          </>
        ),
      },
      {
        title: "How AI Can Contribute",
        content: (
          <>
            <p>Machine learning accelerates battery research by predicting material stability from crystal structure, simulating ion diffusion pathways, identifying promising cathode chemistries from literature data, and optimizing synthesis conditions to improve yield and reproducibility.</p>
            <p>Our diffusion-based generative models can propose entirely new crystallographic structures optimized for specific electrochemical properties, dramatically shortening the discovery-to-validation cycle.</p>
          </>
        ),
      },
    ]}
  />
);

export default BatteriesPage;
