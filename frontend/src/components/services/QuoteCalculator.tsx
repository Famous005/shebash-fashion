"use client";

import { useState } from "react";
import { Service, QuoteResponse } from "@/lib/types";
import { formatNaira } from "@/lib/format";
import { api } from "@/lib/api";

interface QuoteCalculatorProps {
  service:            Service;
  embellishments:     Service[];   // stoning + beadwork services for add-on
  onClose:            () => void;
}

export default function QuoteCalculator({ service, embellishments, onClose }: QuoteCalculatorProps) {
  const [embellishmentId, setEmbellishmentId] = useState<number | "">("");
  const [quantity,        setQuantity]        = useState(1);
  const [quote,           setQuote]           = useState<QuoteResponse | null>(null);
  const [loading,         setLoading]         = useState(false);
  const [error,           setError]           = useState<string | null>(null);

  const canAddEmbellishment = service.service_type === "bespoke_sewing";

  async function fetchQuote() {
    setLoading(true);
    setError(null);
    setQuote(null);
    try {
      const payload: Record<string, unknown> = {
        service_id: service.id,
        quantity,
      };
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

  return (
    <div
      style={{
        position:        "fixed",
        inset:           0,
        backgroundColor: "rgba(0,0,0,0.85)",
        display:         "flex",
        alignItems:      "center",
        justifyContent:  "center",
        zIndex:          100,
        padding:         "1.5rem",
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          backgroundColor: "#0A0A0A",
          border:          "1px solid rgba(201,168,76,0.25)",
          padding:         "2rem",
          width:           "100%",
          maxWidth:        "28rem",
          display:         "flex",
          flexDirection:   "column",
          gap:             "1.25rem",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.68rem", color: "#C9A84C", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.3rem" }}>
              Price Quote
            </p>
            <h2 className="font-serif" style={{ fontSize: "1.3rem", fontWeight: 500, color: "#FFFFFF" }}>
              {service.name}
            </h2>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.4)", fontSize: "1.2rem", cursor: "pointer", lineHeight: 1 }}>
            ✕
          </button>
        </div>

        {/* Quantity */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>
            Quantity
          </label>
          <input
            type="number"
            min={1}
            max={50}
            value={quantity}
            onChange={e => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
            style={{ backgroundColor: "#000", border: "1px solid rgba(201,168,76,0.2)", color: "#FFF", fontFamily: "var(--font-sans)", fontSize: "0.9rem", padding: "0.6rem 0.9rem", width: "100%" }}
          />
        </div>

        {/* Embellishment add-on (sewing services only) */}
        {canAddEmbellishment && embellishments.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
            <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>
              Add Stoning / Beadwork (optional)
            </label>
            <select
              value={embellishmentId}
              onChange={e => setEmbellishmentId(e.target.value === "" ? "" : parseInt(e.target.value))}
              style={{ backgroundColor: "#000", border: "1px solid rgba(201,168,76,0.2)", color: "#FFF", fontFamily: "var(--font-sans)", fontSize: "0.85rem", padding: "0.6rem 0.9rem", width: "100%", appearance: "none" }}
            >
              <option value="">None</option>
              {embellishments.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} — {formatNaira(s.base_price_ngn)}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Get Quote button */}
        <button
          onClick={fetchQuote}
          disabled={loading}
          className="btn-gold"
          style={{ border: "none", cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1, textAlign: "center" }}
        >
          {loading ? "Calculating..." : "Calculate Quote"}
        </button>

        {/* Error */}
        {error && (
          <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.8rem", color: "#E8A0A0" }}>{error}</p>
        )}

        {/* Quote result */}
        {quote && (
          <div style={{ borderTop: "1px solid rgba(201,168,76,0.15)", paddingTop: "1.25rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.5)" }}>
                Unit price
              </span>
              <span className="font-serif" style={{ fontSize: "1.5rem", fontWeight: 500, color: "#C9A84C" }}>
                {formatNaira(quote.unit_price_ngn)}
              </span>
            </div>
            {quantity > 1 && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.4)" }}>
                  Total ({quantity} ×)
                </span>
                <span className="font-serif" style={{ fontSize: "1rem", color: "#C9A84C" }}>
                  {formatNaira(parseFloat(quote.unit_price_ngn) * quantity)}
                </span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.4)" }}>
                Estimated turnaround
              </span>
              <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.7)" }}>
                {quote.estimated_days} day{quote.estimated_days !== 1 ? "s" : ""}
              </span>
            </div>
            <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "rgba(255,255,255,0.3)", marginTop: "0.25rem" }}>
              This is an estimate. Final price confirmed at checkout.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}