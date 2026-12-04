"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Service, QuoteResponse, MeasurementProfile, PaginatedResponse } from "@/lib/types";
import { formatNaira } from "@/lib/format";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

interface QuoteCalculatorProps {
  service: Service;
  embellishments: Service[];
  onClose: () => void;
}

type FabricSource = "client_supplied_dropoff_or_waybill" | "purchased_from_store";
type Placement = "none" | "neckline_only" | "neckline_and_sleeves" | "scattered_full_body" | "heavy_full_couture";

const PLACEMENT_LABELS: Record<Placement, string> = {
  none: "None",
  neckline_only: "Neckline Only",
  neckline_and_sleeves: "Neckline & Sleeves",
  scattered_full_body: "Scattered Full Body",
  heavy_full_couture: "Heavy Full Couture",
};

export default function QuoteCalculator({ service, embellishments, onClose }: QuoteCalculatorProps) {
  const { user } = useAuth();
  const { addService } = useCart();

  const [embellishmentId, setEmbellishmentId] = useState<number | "">("");
  const [quote,           setQuote]           = useState<QuoteResponse | null>(null);
  const [loading,         setLoading]         = useState(false);
  const [error,           setError]           = useState<string | null>(null);

  const [fabricSource,    setFabricSource]    = useState<FabricSource>("client_supplied_dropoff_or_waybill");
  const [placement,       setPlacement]       = useState<Placement>("none");
  const [color,           setColor]           = useState("");
  const [instructions,    setInstructions]    = useState("");
  const [profiles,        setProfiles]        = useState<MeasurementProfile[]>([]);
  const [profileId,       setProfileId]       = useState<number | "">("");
  const [added,           setAdded]           = useState(false);

  const canAddEmbellishment = service.service_type === "bespoke_sewing";
  const needsPlacement = service.service_type === "stoning" || service.service_type === "beadwork" ||
    (canAddEmbellishment && embellishmentId !== "");
  const needsColor = service.service_type === "stoning" || service.service_type === "beadwork" ||
    (canAddEmbellishment && embellishmentId !== "");
  const needsMeasurement = service.service_type === "bespoke_sewing";

  useEffect(() => {
    if (user && needsMeasurement) {
      api.get<PaginatedResponse<MeasurementProfile>>("/measurements/", true)
        .then(data => setProfiles(data.results))
        .catch(() => {});
    }
  }, [user, needsMeasurement]);

  async function fetchQuote() {
    setLoading(true);
    setError(null);
    setQuote(null);
    try {
      const payload: Record<string, unknown> = { service_id: service.id, quantity: 1 };
      if (canAddEmbellishment && embellishmentId !== "") {
        payload.embellishment_service_id = embellishmentId;
      }
      const result = await api.post<QuoteResponse>("/services/quote/", payload);
      setQuote(result);
    } catch (err) {
      const e = err as { error?: string };
      setError(e.error ?? "Could not get quote. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleAddToCart() {
    if (!quote) return;
    const chosenEmbellishment = embellishments.find(e => e.id === embellishmentId);
    const chosenProfile = profiles.find(p => p.id === profileId);

    addService({
      service_id: service.id,
      service_name: service.name,
      service_type: service.service_type,
      unit_price_ngn: quote.unit_price_ngn,
      estimated_days: quote.estimated_days,
      embellishment_service_id: embellishmentId === "" ? undefined : embellishmentId,
      embellishment_name: chosenEmbellishment?.name,
      fabric_source: fabricSource,
      embellishment_placement: needsPlacement ? placement : undefined,
      stone_or_bead_color: color || undefined,
      special_instructions: instructions || undefined,
      measurement_profile_id: profileId === "" ? undefined : profileId,
      measurement_profile_label: chosenProfile?.profile_label,
    });
    setAdded(true);
    setTimeout(() => { setAdded(false); onClose(); }, 1200);
  }

  const inputStyle: React.CSSProperties = {
    backgroundColor: "#000", border: "1px solid rgba(201,168,76,0.2)", color: "#FFF",
    fontFamily: "var(--font-sans)", fontSize: "0.85rem", padding: "0.6rem 0.8rem", width: "100%",
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: "1.5rem", overflowY: "auto" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.25)", padding: "2rem", width: "100%", maxWidth: "28rem", display: "flex", flexDirection: "column", gap: "1.25rem", maxHeight: "90vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.68rem", color: "#C9A84C", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.3rem" }}>Price Quote</p>
            <h2 className="font-serif" style={{ fontSize: "1.3rem", fontWeight: 500, color: "#FFFFFF" }}>{service.name}</h2>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.4)", fontSize: "1.2rem", cursor: "pointer", lineHeight: 1 }}>✕</button>
        </div>

        {canAddEmbellishment && embellishments.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
            <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Add Stoning / Beadwork (optional)</label>
            <select value={embellishmentId} onChange={e => { setEmbellishmentId(e.target.value === "" ? "" : parseInt(e.target.value)); setQuote(null); }} style={{ ...inputStyle, appearance: "none" }}>
              <option value="">None</option>
              {embellishments.map(s => (
                <option key={s.id} value={s.id}>{s.name} — {formatNaira(s.base_price_ngn)}</option>
              ))}
            </select>
          </div>
        )}

        <button onClick={fetchQuote} disabled={loading} className="btn-gold" style={{ border: "none", cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1, textAlign: "center" }}>
          {loading ? "Calculating..." : "Calculate Quote"}
        </button>

        {error && <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.8rem", color: "#E8A0A0" }}>{error}</p>}

        {quote && (
          <>
            <div style={{ borderTop: "1px solid rgba(201,168,76,0.15)", paddingTop: "1.25rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.5)" }}>Price</span>
                <span className="font-serif" style={{ fontSize: "1.5rem", fontWeight: 500, color: "#C9A84C" }}>{formatNaira(quote.unit_price_ngn)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.4)" }}>Estimated turnaround</span>
                <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.7)" }}>{quote.estimated_days} day{quote.estimated_days !== 1 ? "s" : ""}</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1rem", borderTop: "1px solid rgba(201,168,76,0.15)", paddingTop: "1.25rem" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Fabric Source</label>
                <select value={fabricSource} onChange={e => setFabricSource(e.target.value as FabricSource)} style={{ ...inputStyle, appearance: "none" }}>
                  <option value="client_supplied_dropoff_or_waybill">I&apos;ll supply / drop off my own fabric</option>
                  <option value="purchased_from_store">Purchase fabric from the store</option>
                </select>
              </div>

              {needsPlacement && (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                  <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Embellishment Placement</label>
                  <select value={placement} onChange={e => setPlacement(e.target.value as Placement)} style={{ ...inputStyle, appearance: "none" }}>
                    {Object.entries(PLACEMENT_LABELS).map(([val, lbl]) => (
                      <option key={val} value={val}>{lbl}</option>
                    ))}
                  </select>
                </div>
              )}

              {needsColor && (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                  <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Stone / Bead Colour (optional)</label>
                  <input value={color} onChange={e => setColor(e.target.value)} placeholder="e.g. Gold, Silver AB, Crystal Clear" style={inputStyle} />
                </div>
              )}

              {needsMeasurement && (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                  <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Measurement Profile</label>
                  {!user ? (
                    <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.4)" }}>
                      <Link href="/auth/login" style={{ color: "#C9A84C" }}>Sign in</Link> to attach saved measurements, or add them after checkout.
                    </p>
                  ) : profiles.length === 0 ? (
                    <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.4)" }}>
                      No saved profiles. <Link href="/account/measurements" style={{ color: "#C9A84C" }}>Add one</Link> or book an in-person fitting.
                    </p>
                  ) : (
                    <select value={profileId} onChange={e => setProfileId(e.target.value === "" ? "" : parseInt(e.target.value))} style={{ ...inputStyle, appearance: "none" }}>
                      <option value="">Select a profile</option>
                      {profiles.map(p => (
                        <option key={p.id} value={p.id}>{p.profile_label}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Special Instructions (optional)</label>
                <textarea value={instructions} onChange={e => setInstructions(e.target.value)} rows={2} style={{ ...inputStyle, resize: "vertical" }} />
              </div>

              <button
                onClick={handleAddToCart}
                className="btn-gold"
                style={{ border: "none", cursor: "pointer", textAlign: "center", backgroundColor: added ? "#1B4D2E" : "#C9A84C", color: added ? "#FFFFFF" : "#000000" }}
              >
                {added ? "Added to Cart ✓" : "Add to Cart"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}