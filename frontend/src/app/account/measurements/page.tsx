"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import MeasurementCard from "@/components/measurements/MeasurementCard";
import MeasurementForm from "@/components/measurements/MeasurementForm";
import { api } from "@/lib/api";
import { MeasurementProfile, MeasurementPayload, PaginatedResponse } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";

type Mode = "list" | "add" | "edit";

export default function MeasurementsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [profiles, setProfiles] = useState<MeasurementProfile[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [mode,     setMode]     = useState<Mode>("list");
  const [editing,  setEditing]  = useState<MeasurementProfile | null>(null);
  const [error,    setError]    = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) { router.push("/auth/login"); return; }
    if (user) fetchProfiles();
  }, [user, authLoading, router]);

  async function fetchProfiles() {
    setLoading(true);
    try {
      const data = await api.get<PaginatedResponse<MeasurementProfile>>("/measurements/", true);
      setProfiles(data.results);
    } catch {
      setError("Could not load measurement profiles.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd(payload: MeasurementPayload) {
    await api.post<MeasurementProfile>("/measurements/", payload, true);
    await fetchProfiles();
    setMode("list");
  }

  async function handleEdit(payload: MeasurementPayload) {
    if (!editing) return;
    await api.patch<MeasurementProfile>(`/measurements/${editing.id}/`, payload, true);
    await fetchProfiles();
    setMode("list");
    setEditing(null);
  }

  async function handleDelete(id: number) {
    try {
      await api.delete(`/measurements/${id}/`, true);
      setProfiles(prev => prev.filter(p => p.id !== id));
    } catch {
      setError("Could not delete profile.");
    }
  }

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: "4.5rem", backgroundColor: "#000000", minHeight: "100vh" }}>
        <div style={{ maxWidth: "60rem", margin: "0 auto", padding: "3rem 1.5rem 5rem" }}>
          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
            <div>
              <span className="gold-rule" style={{ marginBottom: "1rem" }} />
              <h1 className="font-serif" style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)", fontWeight: 500, color: "#FFFFFF" }}>
                Measurement Profiles
              </h1>
            </div>
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <Link href="/account/measurements/appointment" className="btn-outline" style={{ fontSize: "0.8rem" }}>
                Book In-Person Fitting
              </Link>
              {mode === "list" && (
                <button onClick={() => setMode("add")} className="btn-gold" style={{ fontSize: "0.8rem", border: "none", cursor: "pointer" }}>
                  Add Profile
                </button>
              )}
            </div>
          </div>

          <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "rgba(255,255,255,0.5)", marginBottom: "2rem", maxWidth: "60ch" }}>
            Save your measurements once and reuse them for every bespoke order — for yourself, your daughter, or a bridal party.
            Not sure of your numbers? Book an in-person fitting at our Bida workshop instead.
          </p>

          {error && (
            <div style={{ marginBottom: "1.5rem", padding: "0.75rem 1rem", backgroundColor: "rgba(123,28,46,0.15)", border: "1px solid rgba(123,28,46,0.4)", fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#E8A0A0" }}>
              {error}
            </div>
          )}

          {mode === "add" && (
            <div style={{ marginBottom: "2rem", padding: "1.5rem", backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.15)" }}>
              <h2 className="font-serif" style={{ fontSize: "1.2rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "1.25rem" }}>New Profile</h2>
              <MeasurementForm onSubmit={handleAdd} onCancel={() => setMode("list")} />
            </div>
          )}

          {mode === "edit" && editing && (
            <div style={{ marginBottom: "2rem", padding: "1.5rem", backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.15)" }}>
              <h2 className="font-serif" style={{ fontSize: "1.2rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "1.25rem" }}>Edit Profile</h2>
              <MeasurementForm
                initial={{
                  profile_label: editing.profile_label,
                  bust: editing.bust ? parseFloat(editing.bust) : undefined,
                  underbust: editing.underbust ? parseFloat(editing.underbust) : undefined,
                  waist: editing.waist ? parseFloat(editing.waist) : undefined,
                  hip: editing.hip ? parseFloat(editing.hip) : undefined,
                  shoulder_width: editing.shoulder_width ? parseFloat(editing.shoulder_width) : undefined,
                  half_length: editing.half_length ? parseFloat(editing.half_length) : undefined,
                  blouse_length: editing.blouse_length ? parseFloat(editing.blouse_length) : undefined,
                  sleeve_length: editing.sleeve_length ? parseFloat(editing.sleeve_length) : undefined,
                  armhole: editing.armhole ? parseFloat(editing.armhole) : undefined,
                  skirt_length: editing.skirt_length ? parseFloat(editing.skirt_length) : undefined,
                  gown_length: editing.gown_length ? parseFloat(editing.gown_length) : undefined,
                  fit_preference: editing.fit_preference,
                  padding_preference: editing.padding_preference,
                  lining_preference: editing.lining_preference,
                  notes: editing.notes ?? undefined,
                }}
                onSubmit={handleEdit}
                onCancel={() => { setMode("list"); setEditing(null); }}
                submitLabel="Update Profile"
              />
            </div>
          )}

          {loading ? (
            <div style={{ display: "grid", gap: "1rem" }}>
              {[1, 2].map(i => <div key={i} style={{ height: "10rem", backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.08)" }} />)}
            </div>
          ) : profiles.length === 0 && mode === "list" ? (
            <div style={{ padding: "3rem", textAlign: "center", border: "1px solid rgba(201,168,76,0.1)" }}>
              <p style={{ fontFamily: "var(--font-sans)", color: "rgba(255,255,255,0.4)", fontSize: "0.9rem" }}>
                No measurement profiles saved yet.
              </p>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%,20rem),1fr))", gap: "1rem" }}>
              {profiles.map(p => (
                <MeasurementCard key={p.id} profile={p} onEdit={pr => { setEditing(pr); setMode("edit"); }} onDelete={handleDelete} />
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}