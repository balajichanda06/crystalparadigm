import { Link } from "react-router-dom";
import { Atom } from "lucide-react";

const Footer = () => (
  <footer className="border-t border-border bg-card">
    <div className="container mx-auto px-6 py-16">
      <div className="grid gap-12 md:grid-cols-4">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Atom className="h-6 w-6 text-primary" />
            <span className="font-display text-lg font-bold text-foreground">
              Crystal<span className="text-primary">Paradigm</span>
            </span>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Accelerating materials discovery through AI and scientific intelligence.
          </p>
          <p className="text-sm text-muted-foreground">outreach@crystalparadigm.in</p>
          <p className="text-sm text-muted-foreground">Hyderabad, Telangana, India</p>
        </div>

        <div className="space-y-4">
          <h4 className="font-display text-sm font-semibold text-foreground">Domains</h4>
          <div className="flex flex-col gap-2">
            <Link to="/domains/batteries" className="text-sm text-muted-foreground hover:text-primary transition-colors">Batteries</Link>
            <Link to="/domains/supercapacitors" className="text-sm text-muted-foreground hover:text-primary transition-colors">Supercapacitors</Link>
            <Link to="/domains/rare-earth-magnets" className="text-sm text-muted-foreground hover:text-primary transition-colors">Rare Earth Magnets</Link>
            <Link to="/domains/solar-cells" className="text-sm text-muted-foreground hover:text-primary transition-colors">Solar Cells</Link>
          </div>
        </div>

        <div className="space-y-4">
          <h4 className="font-display text-sm font-semibold text-foreground">Platform</h4>
          <div className="flex flex-col gap-2">
            <Link to="/ai-generator" className="text-sm text-muted-foreground hover:text-primary transition-colors">AI Generator</Link>
            {/* <Link to="/research-intelligence" className="text-sm text-muted-foreground hover:text-primary transition-colors">Research Intelligence</Link> */}
            <Link to="/blog" className="text-sm text-muted-foreground hover:text-primary transition-colors">Blog</Link>
          </div>
        </div>

        <div className="space-y-4">
          <h4 className="font-display text-sm font-semibold text-foreground">Company</h4>
          <div className="flex flex-col gap-2">
            <Link to="/about" className="text-sm text-muted-foreground hover:text-primary transition-colors">About Us</Link>
            <Link to="/about#team" className="text-sm text-muted-foreground hover:text-primary transition-colors">Team</Link>
            <Link to="/about#careers" className="text-sm text-muted-foreground hover:text-primary transition-colors">Careers</Link>
            <Link to="/contact" className="text-sm text-muted-foreground hover:text-primary transition-colors">Contact</Link>
          </div>
        </div>
      </div>

      <div className="mt-12 border-t border-border pt-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} CrystalParadigm. All rights reserved.
      </div>
    </div>
  </footer>
);

export default Footer;
