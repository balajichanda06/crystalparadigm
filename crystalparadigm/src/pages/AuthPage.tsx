import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import AuthForm from "@/components/AuthForm";
import "@/components/AuthModal.css";

export default function AuthPage() {
    const { user, loading } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (!loading && user) {
            navigate("/");
        }
    }, [user, loading, navigate]);

    if (loading) return null;

    return (
        <div className="auth-page-root" style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "hsl(220 60% 8%)",
            padding: "2rem"
        }}>
            <div style={{ width: "100%", maxWidth: "440px" }}>
                <AuthForm onSuccess={() => navigate("/")} />
            </div>
        </div>
    );
}
