import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, Atom, LogIn } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import AuthModal from "./AuthModal";
import UserMenu from "./UserMenu";

const navLinks = [
  { label: "Home", href: "/" },
  {
    label: "Domains",
    href: "#",
    children: [
      { label: "Batteries", href: "/domains/batteries" },
      { label: "Supercapacitors", href: "/domains/supercapacitors" },
      { label: "Rare Earth Magnets", href: "/domains/rare-earth-magnets" },
      { label: "Solar Cells", href: "/domains/solar-cells" },
    ],
  },
  { label: "AI Generator", href: "/ai-generator" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [domainOpen, setDomainOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuth();

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <Atom className="h-7 w-7 text-primary" />
            <span className="font-display text-xl font-bold tracking-tight text-foreground">
              Crystal<span className="text-primary"></span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden items-center gap-8 lg:flex">
            {navLinks.map((link) =>
              link.children ? (
                <div
                  key={link.label}
                  className="relative"
                  onMouseEnter={() => setDomainOpen(true)}
                  onMouseLeave={() => setDomainOpen(false)}
                >
                  <button className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                    {link.label}
                  </button>
                  <AnimatePresence>
                    {domainOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 top-full mt-2 w-56 rounded-lg border border-border bg-card p-2 shadow-lg"
                      >
                        {link.children.map((child) => (
                          <Link
                            key={child.href}
                            to={child.href}
                            className="block rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                          >
                            {child.label}
                          </Link>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`text-sm font-medium transition-colors hover:text-foreground ${location.pathname === link.href
                      ? "text-primary"
                      : "text-muted-foreground"
                    }`}
                >
                  {link.label}
                </Link>
              )
            )}

            {/* Auth area — Sign In button OR user avatar menu */}
            {user ? (
              <UserMenu />
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary transition-all hover:bg-primary/20 hover:border-primary/70"
              >
                <LogIn className="h-4 w-4" />
                Sign In
              </button>
            )}
          </div>

          {/* Mobile toggle */}
          <button
            className="lg:hidden text-foreground"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {/* Mobile Nav */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-border bg-background lg:hidden"
            >
              <div className="container mx-auto px-6 py-4 space-y-3">
                {navLinks.map((link) =>
                  link.children ? (
                    <div key={link.label} className="space-y-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {link.label}
                      </span>
                      {link.children.map((child) => (
                        <Link
                          key={child.href}
                          to={child.href}
                          onClick={() => setMobileOpen(false)}
                          className="block pl-4 py-1.5 text-sm text-secondary-foreground hover:text-primary"
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <Link
                      key={link.href}
                      to={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="block py-1.5 text-sm text-secondary-foreground hover:text-primary"
                    >
                      {link.label}
                    </Link>
                  )
                )}
                {/* Mobile sign-in */}
                {!user && (
                  <button
                    onClick={() => { setMobileOpen(false); setAuthModalOpen(true); }}
                    className="flex w-full items-center gap-2 py-1.5 text-sm font-semibold text-primary hover:text-primary/80"
                  >
                    <LogIn className="h-4 w-4" /> Sign In
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* AuthModal — rendered outside the nav to avoid z-index issues */}
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </>
  );
};

export default Navbar;
