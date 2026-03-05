import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ReactNode } from "react";
import AuthModal from "./AuthModal";

interface ProtectedRouteProps {
    children: ReactNode;
}

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
    const { user, loading } = useAuth();
    const [modalOpen, setModalOpen] = useState(true);

    if (loading) {
        return (
            <div style={{
                height: "100vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "hsl(220 60% 8%)",
                color: "var(--primary)"
            }}>
                <div className="animate-pulse">Loading Platform...</div>
            </div>
        );
    }

    if (!user) {
        return (
            <>
                <div style={{
                    height: "100vh",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "hsl(220 60% 8%)",
                    color: "var(--primary)",
                    gap: "1rem"
                }}>
                    <div style={{ fontSize: "1.2rem", color: "hsl(var(--foreground))", fontWeight: 600 }}>
                        Sign in to access this page
                    </div>
                    <p style={{ color: "hsl(var(--muted-foreground))", fontSize: "0.9rem" }}>
                        Your profile and history are only available when you are signed in.
                    </p>
                </div>
                <AuthModal open={modalOpen} onClose={() => setModalOpen(false)} />
            </>
        );
    }

    return <>{children}</>;
}
