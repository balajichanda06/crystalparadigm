import { ReactNode, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Atom, Menu, X, LogIn, LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import AuthModal from "@/components/AuthModal";
import UserMenu from "@/components/UserMenu";
import "@/components/AuthModal.css";
import "@/components/UserMenu.css";
import "./Layout.css";

interface LayoutProps { children: ReactNode; }

const navLinks = [
  { label: "Home", href: "/" },
  { label: "Domains", href: "/domains/batteries" },
  { label: "AI Generator", href: "/ai-generator" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const { user, loading, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");

  const openLogin = () => { setAuthTab("login"); setAuthOpen(true); };

  return (
    <div className="layout-root" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Navbar */}
      <header className="layout-header">
        <div className="layout-nav-inner">
          {/* Logo */}
          <Link to="/" className="layout-logo">
            <Atom className="text-[#f58220]" size={28} />
            <span className="layout-logo-text">Crystal<span className="text-[#f58220]">Paradigm</span></span>
          </Link>

          {/* Desktop nav */}
          <nav className="layout-nav-links">
            {navLinks.map(link => (
              <Link
                key={link.href}
                to={link.href}
                className={`layout-nav-link ${location.pathname === link.href || (link.href !== "/" && location.pathname.startsWith(link.href)) ? "layout-nav-link--active" : ""}`}
              >
                {link.label}
              </Link>
            ))}
            {/* Profile/Auth links - shown beside Contact on desktop */}
            {!loading && (
              <>
                {user ? (
                  <>
                    <UserMenu />
                  </>
                ) : (
                  <button className="layout-login-btn desktop-only" onClick={openLogin}>
                    <LogIn size={15} />
                    <span>Sign In</span>
                  </button>
                )}
              </>
            )}
          </nav>

          {/* Mobile Auth area / Hamburger */}
          <div className="layout-auth-area">
            {!loading && (
              <>
                {user ? (
                  <div className="mobile-only" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <UserMenu />
                  </div>
                ) : (
                  <button className="layout-login-btn mobile-only" onClick={openLogin}>
                    <LogIn size={15} />
                    <span>Sign In</span>
                  </button>
                )}
              </>
            )}

            {/* Mobile hamburger */}
            <button className="layout-hamburger" onClick={() => setMenuOpen(o => !o)}>
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="layout-mobile-menu">
            {navLinks.map(link => (
              <Link
                key={link.href}
                to={link.href}
                className="layout-mobile-link"
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            {user && (
              <>
                <Link to="/history" className="layout-mobile-link" onClick={() => setMenuOpen(false)}>History</Link>
              </>
            )}
            {!user && (
              <button className="layout-mobile-login" onClick={() => { openLogin(); setMenuOpen(false); }}>
                Sign In / Register
              </button>
            )}
          </div>
        )}
      </header>

      {/* Main content */}
      <main style={{ flex: 1 }}>{children}</main>

      {/* Footer */}
      <footer className="layout-footer">
        <div className="container mx-auto px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Atom className="h-4 w-4 text-[#f58220]" />
            <span>CrystalParadigm © {new Date().getFullYear()}</span>
          </div>
          <p className="text-xs text-muted-foreground text-center max-w-sm">
            AI-powered materials discovery platform. Generated materials are candidates for further experimental validation.
          </p>
        </div>
      </footer>

      {/* Auth modal */}
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} defaultTab={authTab} />
    </div>
  );
}
