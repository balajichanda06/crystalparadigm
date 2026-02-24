import { motion } from "framer-motion";
import { BookOpen, ArrowRight } from "lucide-react";
import Layout from "@/components/Layout";
import { Link } from "react-router-dom";

const posts = [
  {
    date: "Feb 10, 2026",
    title: "How Diffusion Models Are Revolutionizing Crystal Structure Prediction",
    excerpt: "An overview of generative AI architectures applied to crystallographic design, from variational autoencoders to score-based diffusion models.",
    tag: "AI Research",
  },
  {
    date: "Jan 28, 2026",
    title: "Solid-State Electrolytes: Mapping the Compositional Landscape with NLP",
    excerpt: "We extracted 45,000 data points from published literature to build the most comprehensive solid-state electrolyte database to date.",
    tag: "Batteries",
  },
  {
    date: "Jan 15, 2026",
    title: "Rare-Earth-Free Magnets: Progress and AI-Driven Opportunities",
    excerpt: "A review of recent advances in Fe₁₆N₂ and MnAl systems, and how our models are identifying new ternary compositions.",
    tag: "Magnets",
  },
  {
    date: "Dec 20, 2025",
    title: "Building a Materials Science Knowledge Graph from 25,000 Papers",
    excerpt: "Technical deep-dive into our NLP pipeline for entity extraction, relation mapping, and ontology construction.",
    tag: "Platform",
  },
];

const BlogPage = () => (
  <Layout>
    <section className="relative overflow-hidden border-b border-border">
      <div className="absolute inset-0 bg-grid-pattern opacity-20" />
      <div className="container relative mx-auto px-6 py-20">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl">
          <div className="mb-4 flex items-center gap-2 text-primary">
            <BookOpen className="h-5 w-5" />
            <span className="text-sm font-semibold uppercase tracking-wider">Research Updates</span>
          </div>
          <h1 className="font-display text-4xl font-bold text-foreground md:text-5xl">Blog</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Insights from the frontier of AI-driven materials discovery.
          </p>
        </motion.div>
      </div>
    </section>

    <section className="container mx-auto px-6 py-16">
      <div className="grid gap-6 md:grid-cols-2">
        {posts.map((post, i) => (
          <motion.article
            key={i}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="group card-gradient rounded-xl border border-border p-6 hover:border-primary/30 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 mb-3">
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{post.tag}</span>
              <span className="text-xs text-muted-foreground">{post.date}</span>
            </div>
            <h2 className="font-display text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
              {post.title}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{post.excerpt}</p>
            <div className="mt-4 inline-flex items-center gap-1 text-sm text-primary opacity-0 group-hover:opacity-100 transition-opacity">
              Read more <ArrowRight className="h-3 w-3" />
            </div>
          </motion.article>
        ))}
      </div>
    </section>
  </Layout>
);

export default BlogPage;
