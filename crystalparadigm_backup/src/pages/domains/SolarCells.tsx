import { Sun } from "lucide-react";
import DomainPageLayout from "@/components/DomainPageLayout";

const SolarCellsPage = () => (
  <DomainPageLayout
    icon={<Sun className="h-10 w-10" />}
    title="Solar Cells"
    subtitle="Photovoltaic materials convert sunlight directly into electricity. We apply AI to engineer absorber materials with optimal bandgaps, stability, and scalability."
    videoId="L_q6LRgKpTw"
    sections={[
      {
        title: "The Photovoltaic Effect",
        content: (
          <>
            <p>Solar cells operate through the <strong className="text-foreground">photovoltaic effect</strong>: photons from sunlight excite electrons in a semiconductor material, promoting them from the valence band to the conduction band and creating electron-hole pairs.</p>
            <p>A built-in electric field at the <strong className="text-foreground">p-n junction</strong> separates these charge carriers, driving electrons toward the n-type region and holes toward the p-type region. This charge separation generates a voltage that can drive current through an external circuit.</p>
          </>
        ),
      },
      {
        title: "Current Materials Landscape",
        content: (
          <>
            <p><strong className="text-foreground">Crystalline silicon</strong> dominates the market (~95% share) with efficiencies exceeding 26% in lab and ~22% in commercial modules. Its maturity and abundance make it the benchmark, but it's approaching theoretical limits.</p>
            <p><strong className="text-foreground">Perovskites</strong> (ABX₃ structure) have achieved remarkable efficiency gains — from 3.8% in 2009 to over 26% today — with potential for low-cost solution processing. <strong className="text-foreground">CdTe</strong> and <strong className="text-foreground">CIGS</strong> thin films offer complementary advantages for specific applications.</p>
          </>
        ),
      },
      {
        title: "Key Properties",
        content: (
          <ul className="grid gap-2 sm:grid-cols-2">
            {["Bandgap energy", "Carrier mobility", "Defect tolerance", "Absorption coefficient", "Open-circuit voltage (Voc)", "Operational stability", "Moisture resistance", "Scalable processability"].map((p) => (
              <li key={p} className="flex items-center gap-2 rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-secondary-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" /> {p}
              </li>
            ))}
          </ul>
        ),
      },
      {
        title: "Stability Challenges",
        content: (
          <>
            <p>Perovskites, despite their efficiency breakthroughs, suffer from degradation under moisture, heat, UV exposure, and electrical bias. Lead toxicity in lead-halide perovskites raises environmental concerns. Achieving 25+ year operational lifetimes comparable to silicon remains the primary barrier to commercialization.</p>
          </>
        ),
      },
      {
        title: "Future Directions",
        content: (
          <>
            <p><strong className="text-foreground">Tandem solar cells</strong> — stacking perovskite on silicon — have demonstrated efficiencies exceeding 33%, surpassing the single-junction limit. All-perovskite tandems with different bandgap compositions are also being explored.</p>
            <p>AI-based materials discovery enables systematic bandgap engineering, predicting stable perovskite compositions and novel absorber materials. Our models evaluate compositional stability, defect formation energies, and carrier dynamics simultaneously, identifying candidates that balance efficiency with long-term durability.</p>
          </>
        ),
      },
    ]}
  />
);

export default SolarCellsPage;
