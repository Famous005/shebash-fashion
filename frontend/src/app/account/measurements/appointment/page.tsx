"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import AppointmentSlotPicker from "@/components/measurements/AppointmentSlotPicker";
import { api } from "@/lib/api";
import { AppointmentPayload, MeasurementProfile, FitPreference, PaddingPreference, LiningPreference } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";
import { useEffect } from "react";

type FieldErrors = Record<string, string[]>;

export default function AppointmentBookingPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [profileLabel, setProfileLabel] = useState("My Measurements");
  const [notes,         setNotes]        = useState("");
  const [fitPref,       setFitPref]      = useState<FitPreference>("standard_tailored");
  const [paddingPref,   setPaddingPref]  = useState<PaddingPreference>("none");
  const [liningPref,    setLiningPref]   = useState<LiningPreference>("full_cotton_lining");
  const [selectedSlot,  setSelectedSlot] = useState<string | null>(null);
  const [errors,        setErrors]       = useState<FieldErrors>({});
  const [loading,       setLoading]      = useState(false);
  const [success,       setSuccess]      = useState<MeasurementProfile | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push("/auth/login");
  }, [user, authLoading, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot) {
      setErrors({ appointment_datetime: ["Please select a date and time."] });
      return;
    }
    setErrors({});
    setLoading(true);

    const payload: AppointmentPayload = {
      profile_label: profileLabel,
      fit_preference: fitPref,
      padding_preference: paddingPref,
      lining_preference: liningPref,
      appointment_datetime: selectedSlot,
      ...(notes ? { notes } : {}),
    };

    try {
      const result = await api.post<MeasurementProfile>("/measurements/appointment/", payload, true);
      setSuccess(result);
    } catch (err) {
      const e = err as FieldErrors & { error?: string };
      if (e.error) {
        // Slot was taken in the meantime — reset selection
        setErrors({ appointment_datetime: [e.error] });
        setSelectedSlot(null);
      } else {
        setErrors(e);
      }
    } finally {
      setLoading(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    backgroundColor: "#000", border: "1px solid rgba(201,168,76,0.2)", color: "#FFF",
    fontFamily: "var(--font-sans)", fontSize: "0.9rem", padding: "0.7rem 0.9rem", width: "100%",
  };

  if (success) {
    return (
      <>
        <Navbar />
        <main style={{ paddingTop: "4.5rem", backgroundColor: "#000000", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "6rem 1.5rem" }}>
          <div style={{ maxWidth: "28rem", textAlign: "center" }}>
            <span className="gold-rule" style={{ margin: "0 auto 1.5rem" }} />
            <h1 className="font-serif" style={{ fontSize: "1.8rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "1rem" }}>
              Appointment Confirmed
            </h1>
            <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.9rem", color: "rgba(255,255,255,0.6)", marginBottom: "1.5rem" }}>
              Your in-person fitting at our Bida workshop is booked for{" "}
              <span style={{ color: "#C9A84C" }}>
                {success.appointment_datetime && new Date(success.appointment_datetime).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}
              </span>.
            </p>
            <button onClick={() => router.push("/account/measurements")} className="btn-gold" style={{ border: "none", cursor: "pointer" }}>
              View My Profiles
            </button>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: "4.5rem", backgroundColor: "#000000", minHeight: "100vh" }}>
        <div style={{ maxWidth: "36rem", margin: "0 auto", padding: "3rem 1.5rem 5rem" }}>
          <span className="gold-rule" style={{ marginBottom: "1.25rem" }} />
          <h1 className="font-serif" style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)", fontWeight: 500, color: "#FFFFFF", marginBottom: "0.5rem" }}>
            Book In-Person Fitting
          </h1>
          <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "rgba(255,255,255,0.5)", marginBottom: "2rem" }}>
            Visit our Bida workshop and let us take your measurements accurately.
          </p>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>
                Profile Label <span style={{ color: "#C9A84C" }}>*</span>
              </label>
              <input value={profileLabel} onChange={e => setProfileLabel(e.target.value)} required style={inputStyle} />
            </div>

            <AppointmentSlotPicker selectedSlot={selectedSlot} onSelectSlot={setSelectedSlot} />
            {errors.appointment_datetime?.[0] && (
              <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "#E8A0A0" }}>{errors.appointment_datetime[0]}</p>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%,10rem),1fr))", gap: "1rem" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Fit Preference</label>
                <select value={fitPref} onChange={e => setFitPref(e.target.value as FitPreference)} style={{ ...inputStyle, appearance: "none" }}>
                  <option value="snug_fitted">Snug Fitted</option>
                  <option value="standard_tailored">Standard Tailored</option>
                  <option value="loose_flowing">Loose Flowing</option>
                </select>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Padding</label>
                <select value={paddingPref} onChange={e => setPaddingPref(e.target.value as PaddingPreference)} style={{ ...inputStyle, appearance: "none" }}>
                  <option value="none">None</option>
                  <option value="light_cup">Light Cup</option>
                  <option value="structured_pushup">Structured Push-up</option>
                </select>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Lining</label>
                <select value={liningPref} onChange={e => setLiningPref(e.target.value as LiningPreference)} style={{ ...inputStyle, appearance: "none" }}>
                  <option value="full_cotton_lining">Full Cotton Lining</option>
                  <option value="satin_lining">Satin Lining</option>
                  <option value="unlined">Unlined</option>
                </select>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Notes (optional)</label>
              <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} style={{ ...inputStyle, resize: "vertical" }} placeholder="Anything we should know before your visit" />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-gold"
              style={{ border: "none", cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1, textAlign: "center" }}
            >
              {loading ? "Booking..." : "Confirm Appointment"}
            </button>
          </form>
        </div>
      </main>
      <Footer />
    </>
  );
}