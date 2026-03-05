import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import Layout from "./Layout";

interface DomainPageProps {
  icon: ReactNode;
  title: string;
  subtitle: string;
  sections: {
    title: string;
    content: ReactNode;
  }[];
  videoId?: string;
}

const DomainPageLayout = ({ icon, title, subtitle, sections, videoId }: DomainPageProps) => (
  <Layout>
    {/* Hero */}
    <section className="relative overflow-hidden border-b border-border">
      <div className="absolute inset-0 bg-grid-pattern opacity-30" />
      <div className="container relative mx-auto px-6 py-20">
        <Link
          to="/"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-3xl"
        >
          <div className="mb-4 text-primary">{icon}</div>
          <h1 className="font-display text-4xl font-bold text-foreground md:text-5xl">{title}</h1>
          <p className="mt-4 text-lg text-muted-foreground leading-relaxed">{subtitle}</p>
        </motion.div>
      </div>
    </section>

    {/* Sections */}
    <div className="container mx-auto px-6 py-16 space-y-20">
      {sections.map((section, i) => (
        <motion.section
          key={i}
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.5, delay: i * 0.05 }}
        >
          <h2 className="font-display text-2xl font-semibold text-foreground mb-6 border-l-4 border-primary pl-4">
            {section.title}
          </h2>
          <div className="prose-custom text-muted-foreground leading-relaxed space-y-4">
            {section.content}
          </div>
        </motion.section>
      ))}

      {videoId && (
        <motion.section
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="font-display text-2xl font-semibold text-foreground mb-6 border-l-4 border-primary pl-4">
            Video Explainer
          </h2>
          <div className="aspect-video rounded-lg overflow-hidden border border-border">
            <iframe
              src={`https://www.youtube.com/embed/${videoId}`}
              title="Video"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full"
            />
          </div>
        </motion.section>
      )}
    </div>
  </Layout>
);

export default DomainPageLayout;
