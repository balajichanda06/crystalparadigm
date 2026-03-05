import { motion } from "framer-motion";
import { Atom, Target, Eye, Lightbulb, Users } from "lucide-react";
import Layout from "@/components/Layout";

const team = [
  { name: "Dr. Arjun Mehta", role: "Founder & CEO", desc: "Computational Materials Scientist with 10+ years in DFT simulations and materials informatics.", icon: <Atom className="h-5 w-5" /> },
  { name: "Dr. Sarah Chen", role: "AI Research Lead", desc: "Expert in diffusion models and generative AI applied to physical sciences.", icon: <Lightbulb className="h-5 w-5" /> },
  { name: "Dr. Kenji Yamamoto", role: "Materials Scientist", desc: "Specialist in electrochemistry, battery materials, and electrocatalysis.", icon: <Target className="h-5 w-5" /> },
  { name: "Priya Sharma", role: "Data Engineer", desc: "Scientific NLP, knowledge graph construction, and large-scale data pipelines.", icon: <Users className="h-5 w-5" /> },
];

const careers = [
  "Materials Science Researcher",
  "Computational Chemistry Scientist",
  "ML Engineer for Physical Sciences",
  "Scientific NLP Engineer",
  "Full-Stack Developer",
];

const AboutPage = () => (
  <Layout>
    {/* Hero */}
    <section className="relative overflow-hidden border-b border-border">
      <div className="absolute inset-0 bg-grid-pattern opacity-20" />
      <div className="container relative mx-auto px-6 py-20">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl">
          <h1 className="font-display text-4xl font-bold text-foreground md:text-5xl">About CrystalParadigm</h1>
          <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
            We are a deep-tech startup on a mission to revolutionize how materials are discovered,
            designed, and brought to market.
          </p>
        </motion.div>
      </div>
    </section>

    {/* Mission & Vision */}
    <section className="container mx-auto px-6 py-20">
      <div className="grid gap-8 md:grid-cols-2">
        {[
          { icon: <Target className="h-8 w-8 text-primary" />, title: "Our Mission", text: "To accelerate the global transition to advanced materials by combining AI-driven discovery with deep scientific understanding, reducing R&D timelines from decades to months." },
          { icon: <Eye className="h-8 w-8 text-accent" />, title: "Our Vision", text: "A world where every new technology is built on materials designed by intelligent systems — optimized for performance, sustainability, and manufacturability from day one." },
        ].map((item, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            className="card-gradient rounded-xl border border-border p-8"
          >
            {item.icon}
            <h2 className="mt-4 font-display text-2xl font-semibold text-foreground">{item.title}</h2>
            <p className="mt-3 text-muted-foreground leading-relaxed">{item.text}</p>
          </motion.div>
        ))}
      </div>
    </section>

    {/* Team */}
    <section id="team" className="border-t border-border bg-card">
      <div className="container mx-auto px-6 py-20">
        <h2 className="font-display text-3xl font-bold text-foreground text-center mb-12">Our Team</h2>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {team.map((member, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="card-gradient rounded-xl border border-border p-6 text-center"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                {member.icon}
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-foreground">{member.name}</h3>
              <p className="text-sm text-primary font-medium">{member.role}</p>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">{member.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>

    {/* Careers */}
    <section id="careers" className="border-t border-border">
      <div className="container mx-auto px-6 py-20">
        <h2 className="font-display text-3xl font-bold text-foreground text-center mb-4">Careers</h2>
        <p className="text-center text-muted-foreground mb-10 max-w-xl mx-auto">
          We're looking for exceptional researchers and engineers who want to shape the future of materials science.
        </p>
        <div className="grid gap-3 max-w-lg mx-auto">
          {careers.map((role) => (
            <div key={role} className="flex items-center justify-between rounded-lg border border-border bg-secondary px-5 py-3.5 hover:border-primary/30 transition-colors">
              <span className="text-sm font-medium text-foreground">{role}</span>
              <span className="text-xs text-primary">Open</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  </Layout>
);

export default AboutPage;
