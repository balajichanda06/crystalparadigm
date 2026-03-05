import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { User, History, LogOut, Settings, ChevronDown } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import "./UserMenu.css";

export default function UserMenu() {
    const { user, logout } = useAuth();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    if (!user) return null;

    const initials = user.name
        .split(" ")
        .map(w => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

    return (
        <div className="um-root" ref={ref}>
            <button className="um-trigger" onClick={() => setOpen(o => !o)}>
                <div className="um-avatar">{initials}</div>
                <ChevronDown size={14} className={`um-chevron ${open ? "um-chevron--open" : ""}`} />
            </button>

            <AnimatePresence>
                {open && (
                    <motion.div
                        className="um-dropdown"
                        initial={{ opacity: 0, y: -8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                    >
                        {/* User info */}
                        <div className="um-user-info">
                            <div className="um-avatar um-avatar--lg">{initials}</div>
                            <div>
                                <div className="um-user-name">{user.name}</div>
                                <div className="um-user-email">{user.email}</div>
                                {user.institution && <div className="um-user-inst">{user.institution}</div>}
                            </div>
                        </div>

                        <div className="um-divider" />

                        <Link to="/profile" className="um-item" onClick={() => setOpen(false)}>
                            <Settings size={15} /> Profile Settings
                        </Link>
                        <Link to="/history" className="um-item" onClick={() => setOpen(false)}>
                            <History size={15} /> My History
                        </Link>

                        <div className="um-divider" />

                        <button
                            className="um-item um-item--danger"
                            onClick={() => { logout(); setOpen(false); }}
                        >
                            <LogOut size={15} /> Sign Out
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
