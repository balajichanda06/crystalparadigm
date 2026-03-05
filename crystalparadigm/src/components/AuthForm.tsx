import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { User, Mail, Lock, Loader2, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import "./AuthModal.css";

interface AuthFormProps {
    onSuccess?: () => void;
    defaultTab?: "login" | "register";
}

export default function AuthForm({ onSuccess, defaultTab = "login" }: AuthFormProps) {
    const { login, register } = useAuth();
    const [tab, setTab] = useState<"login" | "register">(defaultTab);
    const [showPass, setShowPass] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [form, setForm] = useState({ name: "", email: "", password: "" });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            if (tab === "login") {
                await login(form.email, form.password);
            } else {
                if (!form.name.trim()) { setError("Name is required"); setLoading(false); return; }
                await register(form.name, form.email, form.password);
            }
            onSuccess?.();
        } catch (err: any) {
            const msg = err.response?.data?.detail || err.message || "Something went wrong";
            setError(typeof msg === "string" ? msg : "Invalid credentials");
        } finally {
            setLoading(false);
        }
    };

    const field = (
        key: keyof typeof form,
        type: string,
        placeholder: string,
        Icon: React.ElementType
    ) => (
        <div className="auth-field">
            <Icon className="auth-field-icon" size={16} />
            <input
                type={type === "password" ? (showPass ? "text" : "password") : type}
                placeholder={placeholder}
                value={form[key]}
                onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                className="auth-input"
                required
                autoComplete={key === "password" ? "current-password" : key === "email" ? "email" : "name"}
            />
            {type === "password" && (
                <button type="button" className="auth-eye" onClick={() => setShowPass(s => !s)} tabIndex={-1}>
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
            )}
        </div>
    );

    return (
        <div className="auth-form-container">
            <div className="auth-header">
                <div className="auth-logo-ring">
                    <User size={20} />
                </div>
                <h2 className="auth-title">
                    {tab === "login" ? "Welcome back" : "Create account"}
                </h2>
                <p className="auth-subtitle">
                    {tab === "login"
                        ? "Sign in to access your material history"
                        : "Join to save & track generated materials"}
                </p>
            </div>

            <div className="auth-tabs">
                <button
                    className={`auth-tab ${tab === "login" ? "auth-tab--active" : ""}`}
                    onClick={() => { setTab("login"); setError(null); }}
                >
                    Sign In
                </button>
                <button
                    className={`auth-tab ${tab === "register" ? "auth-tab--active" : ""}`}
                    onClick={() => { setTab("register"); setError(null); }}
                >
                    Register
                </button>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={tab}
                        initial={{ opacity: 0, x: tab === "login" ? -10 : 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: tab === "login" ? 10 : -10 }}
                        transition={{ duration: 0.18 }}
                    >
                        {tab === "register" && field("name", "text", "Full name", User)}
                        {field("email", "email", "Email address", Mail)}
                        {field("password", "password", "Password", Lock)}
                    </motion.div>
                </AnimatePresence>

                {error && (
                    <motion.div
                        className="auth-error"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        ⚠ {error}
                    </motion.div>
                )}

                <button type="submit" className="auth-submit" disabled={loading}>
                    {loading
                        ? <><Loader2 size={16} className="auth-spinner" /> Processing...</>
                        : tab === "login" ? "Sign In" : "Create Account"
                    }
                </button>
            </form>

            <p className="auth-switch">
                {tab === "login" ? "Don't have an account? " : "Already have an account? "}
                <button type="button" onClick={() => { setTab(tab === "login" ? "register" : "login"); setError(null); }}>
                    {tab === "login" ? "Register" : "Sign In"}
                </button>
            </p>
        </div>
    );
}
