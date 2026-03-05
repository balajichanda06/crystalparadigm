import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Atom,
  Battery,
  Zap,
  Magnet,
  Sun,
  FlaskConical,
  BookOpen,
  Brain,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import Layout from "@/components/Layout";


const stats = [
  { value: "5,000+", label: "Papers Analyzed" },
  { value: "500K+", label: "Material-Property Relationships" },
  { value: "50+", label: "Candidates Generated" },
];

const domains = [
  {
    icon: <Battery className="h-8 w-8" />,
    title: "Batteries",
    description:
      "Advanced cathode/anode materials, solid-state electrolytes, and next-gen lithium & sodium-ion chemistries.",
    href: "/domains/batteries",
    color: "text-primary",
  },
  {
    icon: <Zap className="h-8 w-8" />,
    title: "Supercapacitors",
    description:
      "High surface-area electrodes, nanostructured MXenes, and hybrid energy storage architectures.",
    href: "/domains/supercapacitors",
    color: "text-accent",
  },
  {
    icon: <Magnet className="h-8 w-8" />,
    title: "Rare Earth Magnets",
    description:
      "NdFeB alternatives, rare-earth-free compositions, and AI-driven permanent magnet alloy discovery.",
    href: "/domains/rare-earth-magnets",
    color: "text-primary",
  },
  {
    icon: <Sun className="h-8 w-8" />,
    title: "Solar Cells",
    description:
      "Perovskite stability, tandem architectures, and bandgap-engineered absorber materials.",
    href: "/domains/solar-cells",
    color: "text-accent",
  },
];

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.1 },
  }),
};

const Index = () => {
  return (
    <Layout>
      {/* Hero */}
      <section className="relative min-h-[90vh] flex items-center overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at 70% 50%, hsl(38 92% 30% / 0.18) 0%, hsl(220 60% 8% / 0.95) 60%), radial-gradient(ellipse at 20% 20%, hsl(210 80% 20% / 0.25) 0%, transparent 60%)" }} />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/60" />
          <div className="absolute inset-0 bg-grid-pattern opacity-20" />
        </div>

        <div className="container relative mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="max-w-3xl"
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm text-primary">
              <Sparkles className="h-4 w-4" />
              AI-Powered Materials Discovery
            </div>
            <h1 className="font-display text-4xl font-bold leading-tight text-foreground md:text-6xl lg:text-7xl">
              Accelerating Materials Discovery Through{" "}
              <span className="text-gradient-primary">AI & Scientific Intelligence</span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground md:text-xl leading-relaxed max-w-2xl">
              We analyze global research literature and leverage generative diffusion models to
              design next-generation materials for energy and advanced applications.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                to="/domains/batteries"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-display text-sm font-semibold text-primary-foreground transition-all hover:glow-amber hover:scale-[1.02]"
              >
                Explore Our Domains <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/ai-generator"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-6 py-3 font-display text-sm font-semibold text-secondary-foreground transition-all hover:border-primary/50 hover:bg-secondary/80"
              >
                <Brain className="h-4 w-4" /> Generate New Material
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-lg border border-border px-6 py-3 font-display text-sm font-semibold text-secondary-foreground transition-colors hover:border-accent hover:text-accent"
              >
                Contact Us
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* About */}
      <section className="border-y border-border bg-card">
        <div className="container mx-auto px-6 py-24">
          <div className="grid gap-16 lg:grid-cols-2 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <h2 className="font-display text-3xl font-bold text-foreground md:text-4xl">
                Scientific Intelligence at Scale
              </h2>
              <div className="mt-6 space-y-4 text-muted-foreground leading-relaxed">
                <p>
                  We use AI to analyze thousands of scientific publications, extracting structured
                  knowledge from materials science literature to identify material-property-performance
                  relationships that would take human researchers years to uncover.
                </p>
                <p>
                  Our generative diffusion models — architecturally similar to MatterGen — propose
                  novel material compositions based on learned crystallographic patterns, dramatically
                  reducing R&D cycle times.
                </p>
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                {[
                  { icon: <FlaskConical className="h-4 w-4" />, label: "Materials Analysis" },
                  { icon: <BookOpen className="h-4 w-4" />, label: "Literature Mining" },
                  { icon: <Brain className="h-4 w-4" />, label: "Generative AI" },
                  { icon: <Atom className="h-4 w-4" />, label: "Crystal Design" },
                ].map((tag) => (
                  <span
                    key={tag.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground"
                  >
                    {tag.icon} {tag.label}
                  </span>
                ))}
              </div>
            </motion.div>

            {/* Stats */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="grid gap-6"
            >
              {stats.map((stat, i) => (
                <div
                  key={i}
                  className="card-gradient rounded-xl border border-border p-6 transition-all hover:border-primary/30 hover:glow-amber"
                >
                  <div className="font-display text-3xl font-bold text-primary">{stat.value}</div>
                  <div className="mt-1 text-sm text-muted-foreground">{stat.label}</div>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Domains */}
      <section className="relative">
        <div className="absolute inset-0 bg-grid-pattern opacity-10" />
        <div className="container relative mx-auto px-6 py-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center"
          >
            <h2 className="font-display text-3xl font-bold text-foreground md:text-4xl">
              Core Focus Domains
            </h2>
            <p className="mt-4 text-muted-foreground max-w-2xl mx-auto">
              We target high-impact domains where AI-driven materials discovery can unlock
              transformative breakthroughs in energy and technology.
            </p>
          </motion.div>

          <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {domains.map((domain, i) => (
              <motion.div
                key={domain.title}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
              >
                <Link
                  to={domain.href}
                  className="group block h-full card-gradient rounded-xl border border-border p-6 transition-all hover:border-primary/40 hover:glow-amber"
                >
                  <div className={`${domain.color} mb-4`}>{domain.icon}</div>
                  <h3 className="font-display text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                    {domain.title}
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {domain.description}
                  </p>
                  <div className="mt-4 inline-flex items-center gap-1 text-sm text-primary opacity-0 transition-opacity group-hover:opacity-100">
                    Learn more <ArrowRight className="h-3 w-3" />
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border bg-card">
        <div className="container mx-auto px-6 py-24 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="font-display text-3xl font-bold text-foreground md:text-4xl">
              Ready to Discover New Materials?
            </h2>
            <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
              Use our AI-powered platform to generate novel material candidates with
              optimized properties for your target application.
            </p>
            <div className="mt-8 flex justify-center gap-4">
              <Link
                to="/ai-generator"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-display text-sm font-semibold text-primary-foreground hover:glow-amber transition-all"
              >
                <Brain className="h-4 w-4" /> Try AI Generator
              </Link>
              {/* <Link
                to="/research-intelligence"
                className="inline-flex items-center gap-2 rounded-lg border border-border px-6 py-3 font-display text-sm font-semibold text-secondary-foreground hover:border-accent hover:text-accent transition-colors"
              >
                <BookOpen className="h-4 w-4" /> Research Platform
              </Link> */}
            </div>
          </motion.div>
        </div>
      </section>
    </Layout>
  );
};

export default Index;
