import { Magnet } from "lucide-react";
import DomainPageLayout from "@/components/DomainPageLayout";

const RareEarthMagnetsPage = () => (
  <DomainPageLayout
    icon={<Magnet className="h-10 w-10" />}
    title="Rare Earth Magnets"
    subtitle="Permanent magnets underpin modern technology from electric vehicles to wind turbines. We leverage AI to discover high-performance, sustainable magnetic materials."
    videoId="hFAOXdXZ5TM"
    sections={[
      {
        title: "How Permanent Magnets Work",
        content: (
          <>
            <p>Permanent magnets generate persistent magnetic fields through the alignment of magnetic domains — microscopic regions where atomic magnetic moments are uniformly oriented. In ferromagnetic materials, exchange interactions between neighboring atoms create spontaneous magnetization within each domain.</p>
            <p>The key to a strong permanent magnet is <strong className="text-foreground">magnetocrystalline anisotropy</strong>: the crystal structure creates preferred magnetization directions that resist demagnetization, giving the magnet its "permanence."</p>
          </>
        ),
      },
      {
        title: "Current Materials",
        content: (
          <>
            <p><strong className="text-foreground">NdFeB (Neodymium-Iron-Boron)</strong> magnets are the strongest commercially available, with energy products exceeding 50 MGOe. They are essential in EV motors, wind generators, and consumer electronics.</p>
            <p><strong className="text-foreground">SmCo (Samarium-Cobalt)</strong> magnets offer superior thermal stability and corrosion resistance, making them critical for aerospace and military applications. However, both systems depend heavily on rare earth elements with concentrated supply chains.</p>
          </>
        ),
      },
      {
        title: "Magnetic Properties to Optimize",
        content: (
          <ul className="grid gap-2 sm:grid-cols-2">
            {["Coercivity (Hc)", "Remanence (Br)", "Energy product (BHmax)", "Curie temperature (Tc)", "Magnetocrystalline anisotropy", "Corrosion resistance", "Temperature coefficient", "Cost per unit performance"].map((p) => (
              <li key={p} className="flex items-center gap-2 rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-secondary-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" /> {p}
              </li>
            ))}
          </ul>
        ),
      },
      {
        title: "Supply Chain Challenges",
        content: (
          <>
            <p>Over 60% of global rare earth production is concentrated in a single country, creating significant geopolitical risk. Rare earth mining also carries substantial environmental costs, including radioactive waste and habitat destruction.</p>
            <p>These pressures make the discovery of <strong className="text-foreground">rare-earth-free or rare-earth-lean permanent magnets</strong> one of the most critical challenges in materials science today.</p>
          </>
        ),
      },
      {
        title: "Research Opportunities",
        content: (
          <>
            <p>Promising rare-earth-free candidates include Fe₁₆N₂, MnBi, MnAl, and L1₀-FeNi — all with high theoretical anisotropy. The challenge is achieving the right crystal phase and microstructure during synthesis.</p>
            <p>AI-assisted alloy discovery can systematically explore multi-component phase spaces, predict phase stability, and identify compositions with optimal combinations of coercivity and remanence. Our models have already identified several promising ternary and quaternary compositions for experimental validation.</p>
          </>
        ),
      },
    ]}
  />
);

export default RareEarthMagnetsPage;
