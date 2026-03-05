import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import AuthForm from "./AuthForm";
import "./AuthModal.css";

interface AuthModalProps {
    open: boolean;
    onClose: () => void;
    defaultTab?: "login" | "register";
}

export default function AuthModal({ open, onClose, defaultTab = "login" }: AuthModalProps) {
    return (
        <AnimatePresence>
            {open && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        className="auth-backdrop"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                    />
                    {/* Modal */}
                    <motion.div
                        className="auth-modal"
                        initial={{ opacity: 0, scale: 0.94, y: -12 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.94, y: -12 }}
                        transition={{ type: "spring", stiffness: 400, damping: 28 }}
                    >
                        <button className="auth-close" onClick={onClose}><X size={18} /></button>
                        <AuthForm onSuccess={onClose} defaultTab={defaultTab} />
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
