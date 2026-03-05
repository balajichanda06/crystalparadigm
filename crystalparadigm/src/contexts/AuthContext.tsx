import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import axios from "axios";

const API_BASE = "http://172.168.14.28:8000";

export interface User {
    id: string;
    name: string;
    email: string;
    bio?: string;
    institution?: string;
    created_at: string;
    history?: HistoryEntry[];
}

export interface HistoryMaterial {
    name: string;
    formula: string;
    reduced_formula?: string;
    number_of_elements?: number;
    crystal_system?: string;
    space_group_symbol?: string;
    space_group_number?: number;
    elemental_fraction_vector?: Record<string, number>;
    avg_electronegativity?: number;
    valence_electrons?: number;
    cif_data?: string;
}

export interface HistoryEntry {
    job_id: string;
    model_name: string;
    model_label: string;
    params: Record<string, string | number>;
    created_at: string;
    materials: HistoryMaterial[];
}

interface AuthContextType {
    user: User | null;
    token: string | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (name: string, email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    updateProfile: (data: Partial<Pick<User, "name" | "bio" | "institution">>) => Promise<void>;
    refreshHistory: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(() => localStorage.getItem("mg_token"));
    const [loading, setLoading] = useState(true);

    const authHeaders = (t: string) => ({ Authorization: `Bearer ${t}` });

    // Restore session on mount
    useEffect(() => {
        const savedToken = localStorage.getItem("mg_token");
        if (!savedToken) { setLoading(false); return; }
        axios.get(`${API_BASE}/auth/me`, { headers: authHeaders(savedToken) })
            .then(res => { setUser(res.data); setToken(savedToken); })
            .catch(() => { localStorage.removeItem("mg_token"); setToken(null); })
            .finally(() => setLoading(false));
    }, []);

    const login = async (email: string, password: string) => {
        const res = await axios.post(`${API_BASE}/auth/login`, { email, password });
        localStorage.setItem("mg_token", res.data.token);
        setToken(res.data.token);
        setUser(res.data.user);
    };

    const register = async (name: string, email: string, password: string) => {
        const res = await axios.post(`${API_BASE}/auth/register`, { name, email, password });
        localStorage.setItem("mg_token", res.data.token);
        setToken(res.data.token);
        setUser(res.data.user);
    };

    const logout = async () => {
        if (token) {
            await axios.post(`${API_BASE}/auth/logout`, {}, { headers: authHeaders(token) }).catch(() => { });
        }
        localStorage.removeItem("mg_token");
        setToken(null);
        setUser(null);
    };

    const updateProfile = async (data: Partial<Pick<User, "name" | "bio" | "institution">>) => {
        if (!token) throw new Error("Not authenticated");
        const res = await axios.patch(`${API_BASE}/auth/me`, data, { headers: authHeaders(token) });
        setUser(res.data);
    };

    const refreshHistory = async () => {
        if (!token) return;
        const res = await axios.get(`${API_BASE}/auth/history`, { headers: authHeaders(token) });
        setUser(prev => prev ? { ...prev, history: res.data.history } : prev);
    };

    return (
        <AuthContext.Provider value={{ user, token, loading, login, register, logout, updateProfile, refreshHistory }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used within AuthProvider");
    return ctx;
}
