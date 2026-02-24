import { useState } from "react";
import { motion } from "framer-motion";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import Layout from "@/components/Layout";

const ContactPage = () => {
  const [submitted, setSubmitted] = useState(false);

  return (
    <Layout>
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-grid-pattern opacity-20" />
        <div className="container relative mx-auto px-6 py-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl">
            <h1 className="font-display text-4xl font-bold text-foreground md:text-5xl">Contact Us</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Interested in collaboration, investment, or learning more about our platform?
            </p>
          </motion.div>
        </div>
      </section>

      <section className="container mx-auto px-6 py-16">
        <div className="grid gap-12 lg:grid-cols-2">
          {/* Info */}
          <div className="space-y-8">
            <div className="card-gradient rounded-xl border border-border p-6 space-y-6">
              <div className="flex items-start gap-4">
                <Mail className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-foreground">Email</h3>
                  <p className="text-sm text-muted-foreground">outreach@crystalparadigm.in</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <Phone className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-foreground">Phone</h3>
                  <p className="text-sm text-muted-foreground">+91-XXXXX-XXXXX</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <MapPin className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-foreground">Location</h3>
                  <p className="text-sm text-muted-foreground">Teleparadigm Towers, Kachawani Singaram, Uppal<br />Hyderabad, Telangana, India</p>
                </div>
              </div>
            </div>
          </div>

          {/* Form */}
          <motion.div initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
            {submitted ? (
              <div className="flex h-full items-center justify-center rounded-xl border border-border bg-secondary p-12 text-center">
                <div>
                  <Send className="mx-auto h-10 w-10 text-primary" />
                  <h3 className="mt-4 font-display text-xl font-semibold text-foreground">Message Sent!</h3>
                  <p className="mt-2 text-sm text-muted-foreground">We'll get back to you shortly.</p>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }}
                className="space-y-4"
              >
                {[
                  { label: "Name", type: "text", placeholder: "Your name" },
                  { label: "Email", type: "email", placeholder: "your@email.com" },
                  { label: "Organization", type: "text", placeholder: "Company / University" },
                ].map((field) => (
                  <div key={field.label}>
                    <label className="block text-sm font-medium text-foreground mb-1.5">{field.label}</label>
                    <input
                      type={field.type}
                      placeholder={field.placeholder}
                      required
                      className="w-full rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors"
                    />
                  </div>
                ))}
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Message</label>
                  <textarea
                    rows={5}
                    placeholder="Tell us about your interest..."
                    required
                    className="w-full rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors resize-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-display text-sm font-semibold text-primary-foreground hover:glow-amber transition-all w-full justify-center"
                >
                  <Send className="h-4 w-4" /> Send Message
                </button>
              </form>
            )}
          </motion.div>
        </div>
      </section>
    </Layout>
  );
};

export default ContactPage;
