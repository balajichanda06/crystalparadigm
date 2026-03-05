import { useState } from "react";
import { motion } from "framer-motion";
import { User, Mail, Building, Atom, Calendar, Edit3, Check, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import Layout from "@/components/Layout";
import "./ProfilePage.css";

export default function ProfilePage() {
    const { user, updateProfile } = useAuth();
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState({
        name: user?.name || "",
        bio: user?.bio || "",
        institution: user?.institution || "",
    });
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!user) return null;

    const initials = user.name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);

    const handleSave = async () => {
        setSaving(true);
        setError(null);
        try {
            await updateProfile(form);
            setEditing(false);
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
        } catch {
            setError("Failed to update profile");
        } finally {
            setSaving(false);
        }
    };

    const cancelEdit = () => {
        setForm({ name: user.name, bio: user.bio || "", institution: user.institution || "" });
        setEditing(false);
        setError(null);
    };

    const totalMaterials = (user.history || []).reduce((acc, h) => acc + (h.materials?.length || 0), 0);
    const totalRuns = (user.history || []).length;

    return (
        <Layout>
            <section className="profile-hero">
                <div className="container mx-auto px-6 py-16">
                    <motion.div
                        className="profile-card"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        {/* Avatar + name */}
                        <div className="profile-top">
                            <div className="profile-avatar-wrap">
                                <div className="profile-avatar">{initials}</div>
                                <div className="profile-avatar-glow" />
                            </div>
                            <div className="profile-identity">
                                {editing ? (
                                    <input
                                        className="profile-name-input"
                                        value={form.name}
                                        onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                                        placeholder="Full name"
                                    />
                                ) : (
                                    <h1 className="profile-name">{user.name}</h1>
                                )}
                                <p className="profile-email"><Mail size={13} /> {user.email}</p>
                                {user.institution && !editing && (
                                    <p className="profile-inst"><Building size={13} /> {user.institution}</p>
                                )}
                            </div>
                            {!editing ? (
                                <button className="profile-edit-btn" onClick={() => setEditing(true)}>
                                    <Edit3 size={14} /> Edit Profile
                                </button>
                            ) : (
                                <div className="profile-edit-actions">
                                    <button className="profile-save-btn" onClick={handleSave} disabled={saving}>
                                        <Check size={14} /> {saving ? "Saving…" : "Save"}
                                    </button>
                                    <button className="profile-cancel-btn" onClick={cancelEdit}>
                                        <X size={14} />
                                    </button>
                                </div>
                            )}
                        </div>

                        {error && <div className="profile-error">⚠ {error}</div>}
                        {saved && <div className="profile-saved">✓ Profile updated successfully</div>}

                        {/* Stats */}
                        <div className="profile-stats">
                            <div className="profile-stat">
                                <Atom size={18} className="profile-stat-icon" />
                                <div className="profile-stat-val">{totalMaterials}</div>
                                <div className="profile-stat-label">Materials Generated</div>
                            </div>
                            <div className="profile-stat">
                                <div className="profile-stat-val">{totalRuns}</div>
                                <div className="profile-stat-label">Generation Runs</div>
                            </div>
                            <div className="profile-stat">
                                <Calendar size={18} className="profile-stat-icon" />
                                <div className="profile-stat-val">
                                    {new Date(user.created_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
                                </div>
                                <div className="profile-stat-label">Member Since</div>
                            </div>
                        </div>

                        {/* Edit form fields */}
                        {editing && (
                            <motion.div
                                className="profile-edit-form"
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                            >
                                <div className="profile-field">
                                    <label><Building size={13} /> Institution</label>
                                    <input
                                        className="profile-input"
                                        value={form.institution}
                                        onChange={e => setForm(f => ({ ...f, institution: e.target.value }))}
                                        placeholder="Your institution or organization"
                                    />
                                </div>
                                <div className="profile-field">
                                    <label><User size={13} /> Bio</label>
                                    <textarea
                                        className="profile-input profile-textarea"
                                        value={form.bio}
                                        onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
                                        placeholder="A short bio about yourself and your research…"
                                        rows={3}
                                    />
                                </div>
                            </motion.div>
                        )}

                        {/* Bio display */}
                        {!editing && user.bio && (
                            <div className="profile-bio">
                                <p>{user.bio}</p>
                            </div>
                        )}
                    </motion.div>
                </div>
            </section>
        </Layout>
    );
}
