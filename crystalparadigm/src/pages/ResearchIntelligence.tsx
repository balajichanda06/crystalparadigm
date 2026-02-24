import { motion } from "framer-motion";
import { BookOpen, Network, Brain, Database, Search, GitBranch, ArrowRight } from "lucide-react";
import Layout from "@/components/Layout";
import { Link } from "react-router-dom";

const pipeline = [
  { icon: <Search className="h-6 w-6" />, title: "Paper Ingestion", desc: "Automated collection and parsing of peer-reviewed publications across materials science journals." },
  { icon: <BookOpen className="h-6 w-6" />, title: "NLP Extraction", desc: "Named entity recognition and relation extraction to identify materials, properties, synthesis conditions, and performance metrics." },
  { icon: <Database className="h-6 w-6" />, title: "Ontology Building", desc: "Construction of a structured materials ontology mapping relationships between compositions, structures, and functional properties." },
  { icon: <Network className="h-6 w-6" />, title: "Knowledge Graph", desc: "Graph-based representation of material-property networks enabling traversal, inference, and pattern discovery." },
  { icon: <GitBranch className="h-6 w-6" />, title: "Trend Analysis", desc: "Identification of emerging research trends, underexplored compositional spaces, and high-impact material families." },
  { icon: <Brain className="h-6 w-6" />, title: "AI Generation", desc: "Diffusion models trained on extracted data propose novel materials optimized for user-specified performance criteria." },
];

const ResearchIntelligencePage = () => (
  <Layout>
    <section className="relative overflow-hidden border-b border-border">
      <div className="absolute inset-0 bg-grid-pattern opacity-20" />
      <div className="container relative mx-auto px-6 py-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-3xl"
        >
          <h1 className="font-display text-4xl font-bold text-foreground md:text-5xl">
            Research Intelligence Platform
          </h1>
          <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
            Our NLP-driven pipeline transforms unstructured scientific literature into actionable
            materials intelligence — from raw papers to structured knowledge graphs and AI-ready datasets.
          </p>
        </motion.div>
      </div>
    </section>

    {/* Pipeline */}
    <section className="container mx-auto px-6 py-20">
      <h2 className="font-display text-2xl font-semibold text-foreground mb-12 text-center">
        AI Pipeline Architecture
      </h2>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {pipeline.map((step, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="card-gradient rounded-xl border border-border p-6 hover:border-primary/30 transition-colors group"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="rounded-lg bg-primary/10 p-2.5 text-primary group-hover:bg-primary/20 transition-colors">
                {step.icon}
              </div>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Step {i + 1}
              </span>
            </div>
            <h3 className="font-display text-lg font-semibold text-foreground">{step.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
          </motion.div>
        ))}
      </div>
    </section>

    {/* CTA */}
    <section className="border-t border-border bg-card">
      <div className="container mx-auto px-6 py-16 text-center">
        <h2 className="font-display text-2xl font-bold text-foreground">
          Ready to Explore AI-Generated Materials?
        </h2>
        <p className="mt-3 text-muted-foreground">
          Use our platform to generate novel candidate materials from extracted scientific knowledge.
        </p>
        <Link
          to="/ai-generator"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-display text-sm font-semibold text-primary-foreground hover:glow-amber transition-all"
        >
          Try AI Generator <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  </Layout>
);

export default ResearchIntelligencePage;
