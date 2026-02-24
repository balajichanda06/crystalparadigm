import { Zap } from "lucide-react";
import DomainPageLayout from "@/components/DomainPageLayout";

const SupercapacitorsPage = () => (
  <DomainPageLayout
    icon={<Zap className="h-10 w-10" />}
    title="Supercapacitors"
    subtitle="Ultra-fast energy storage devices bridging the gap between conventional capacitors and batteries. We design novel electrode architectures for unprecedented power density."
    videoId="-7T-6XdiRTw"
    sections={[
      {
        title: "Working Principle",
        content: (
          <>
            <p>Supercapacitors store energy through two primary mechanisms: <strong className="text-foreground">electrostatic double-layer capacitance (EDLC)</strong>, where charge accumulates at the electrode-electrolyte interface, and <strong className="text-foreground">pseudocapacitance</strong>, involving fast, reversible faradaic reactions at or near the electrode surface.</p>
            <p>The double layer forms when ions from the electrolyte are attracted to the charged electrode surface, creating two parallel layers of charge. This mechanism enables extremely fast charge/discharge rates (seconds vs. hours for batteries) with virtually unlimited cycle life.</p>
          </>
        ),
      },
      {
        title: "Materials Used",
        content: (
          <>
            <p><strong className="text-foreground">Activated carbon</strong> remains the most common EDLC material due to its high surface area (up to 3,000 m²/g) and low cost. <strong className="text-foreground">Graphene</strong> offers superior electronic conductivity and mechanical flexibility.</p>
            <p><strong className="text-foreground">MXenes</strong> (2D transition metal carbides/nitrides) have emerged as breakthrough pseudocapacitive materials with metallic conductivity and hydrophilic surfaces. <strong className="text-foreground">Metal oxides</strong> such as RuO₂ and MnO₂ provide high pseudocapacitance but face conductivity limitations.</p>
          </>
        ),
      },
      {
        title: "Key Properties to Optimize",
        content: (
          <ul className="grid gap-2 sm:grid-cols-2">
            {["Specific surface area", "Electrical conductivity", "Pore size distribution", "Electrochemical stability window", "Wettability", "Pseudocapacitive activity", "Rate capability", "Volumetric capacitance"].map((p) => (
              <li key={p} className="flex items-center gap-2 rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-secondary-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" /> {p}
              </li>
            ))}
          </ul>
        ),
      },
      {
        title: "Research Directions",
        content: (
          <>
            <p><strong className="text-foreground">Hybrid capacitors</strong> combine battery-type and capacitor-type electrodes to achieve both high energy and power density. <strong className="text-foreground">Nanostructured electrodes</strong> with hierarchical porosity maximize both ion accessibility and active surface area.</p>
            <p>AI-driven optimization of pore structure — including pore size distribution, tortuosity, and surface functionalization — can unlock performance levels unattainable through empirical approaches alone. Our models learn structure-property relationships across thousands of reported electrode architectures.</p>
          </>
        ),
      },
    ]}
  />
);

export default SupercapacitorsPage;
