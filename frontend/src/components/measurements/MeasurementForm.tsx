"use client";

import { useState } from "react";
import { MEASUREMENT_FIELDS } from "@/lib/measurementBounds";
import { MeasurementPayload, FitPreference, PaddingPreference, LiningPreference } from "@/lib/types";

type FieldErrors = Record<string, string[]>;

interface MeasurementFormProps {
  initial?: Partial<MeasurementPayload>;
  onSubmit: (payload: MeasurementPayload) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

export default function MeasurementForm({
  initial = {},
  onSubmit,
  onCancel,
  submitLabel = "Save Profile",
}: MeasurementFormProps) {
  const [label, setLabel] = useState(initial.profile_label ?? "My Measurements");
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    MEASUREMENT_FIELDS.forEach(f => {
      const v = (initial as Record<string, unknown>)[f.key];
      init[f.key] = v !== undefined && v !== null ? String(v) : "";
    });
    return init;
  });
  const [fitPref,     setFitPref]     = useState<FitPreference>(initial.fit_preference ?? "standard_tailored");
  const [paddingPref, setPaddingPref] = useState<PaddingPreference>(initial.padding_preference ?? "none");
  const [liningPref,  setLiningPref]  = useState<LiningPreference>(initial.lining_preference ?? "full_cotton_lining");
  const [notes,       setNotes]       = useState(initial.notes ?? "");
  const [errors,      setErrors]      = useState<FieldErrors>({});
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [loading,     setLoading]     = useState(false);

  function handleFieldChange(key: string, raw: string) {
    setValues(prev => ({ ...prev, [key]: raw }));
    // Client-side bound validation
    const field = MEASUREMENT_FIELDS.find(f => f.key === key);
    if (!field || raw === "") {
      setLocalErrors(prev => { const n = { ...prev }; delete n[key]; return n; });
      return;
    }
    const num = parseFloat(raw);
    if (isNaN(num) || num < field.min || num > field.max) {
      setLocalErrors(prev => ({ ...prev, [key]: `Must be between ${field.min}" and ${field.max}"` }));
    } else {
      setLocalErrors(prev => { const n = { ...prev }; delete n[key]; return n; });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    if (Object.keys(localErrors).length > 0) return;

    const payload: MeasurementPayload = {
      profile_label: label,
      fit_preference: fitPref,
      padding_preference: paddingPref,
      lining_preference: liningPref,
      ...(notes ? { notes } : {}),
    };
    const payloadRecord: Record<string, unknown> = { ...payload };
    MEASUREMENT_FIELDS.forEach(f => {
      const raw = values[f.key];
      if (raw !== "" && raw !== undefined) {
        payloadRecord[f.key] = parseFloat(raw);
      }
    });

    setLoading(true);
    try {
      await onSubmit(payloadRecord as unknown as MeasurementPayload);
    } catch (err) {
      setErrors(err as FieldErrors);
    } finally {
      setLoading(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    backgroundColor: "#000",
    border: "1px solid rgba(201,168,76,0.2)",
    color: "#FFF",
    fontFamily: "var(--font-sans)",
    fontSize: "0.85rem",
    padding: "0.6rem 0.8rem",
    width: "100%",
  };
  const selectStyle: React.CSSProperties = { ...inputStyle, appearance: "none" as const };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Profile label */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
        <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>
          Profile Label <span style={{ color: "#C9A84C" }}>*</span>
        </label>
        <input
          value={label}
          onChange={e => setLabel(e.target.value)}
          placeholder="e.g. My Measurements, Daughter's, Bridal Party 1"
          required
          style={inputStyle}
        />
        {errors.profile_label?.[0] && (
          <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "#E8A0A0" }}>{errors.profile_label[0]}</p>
        )}
      </div>

      {/* Measurement fields grid */}
      <div>
        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "#C9A84C", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "0.9rem" }}>
          Body Measurements (inches) — fill what you know, leave the rest blank
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%,13rem),1fr))", gap: "1rem" }}>
          {MEASUREMENT_FIELDS.map(f => (
            <div key={f.key} style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
              <label
                title={f.instruction}
                style={{ fontFamily: "var(--font-sans)", fontSize: "0.75rem", color: "rgba(255,255,255,0.55)" }}
              >
                {f.label} <span style={{ color: "rgba(255,255,255,0.25)" }}>({f.min}–{f.max}&quot;)</span>
              </label>
              <input
                type="number"
                step="0.1"
                value={values[f.key] ?? ""}
                onChange={e => handleFieldChange(f.key, e.target.value)}
                placeholder="—"
                style={{
                  ...inputStyle,
                  borderColor: (localErrors[f.key] || errors[f.key]) ? "#7B1C2E" : "rgba(201,168,76,0.2)",
                }}
              />
              {(localErrors[f.key] || errors[f.key]?.[0]) && (
                <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.68rem", color: "#E8A0A0" }}>
                  {localErrors[f.key] ?? errors[f.key][0]}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Preferences */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%,13rem),1fr))", gap: "1rem" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Fit Preference</label>
          <select value={fitPref} onChange={e => setFitPref(e.target.value as FitPreference)} style={selectStyle}>
            <option value="snug_fitted">Snug Fitted</option>
            <option value="standard_tailored">Standard Tailored</option>
            <option value="loose_flowing">Loose Flowing</option>
          </select>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Padding</label>
          <select value={paddingPref} onChange={e => setPaddingPref(e.target.value as PaddingPreference)} style={selectStyle}>
            <option value="none">None</option>
            <option value="light_cup">Light Cup</option>
            <option value="structured_pushup">Structured Push-up</option>
          </select>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Lining</label>
          <select value={liningPref} onChange={e => setLiningPref(e.target.value as LiningPreference)} style={selectStyle}>
            <option value="full_cotton_lining">Full Cotton Lining</option>
            <option value="satin_lining">Satin Lining</option>
            <option value="unlined">Unlined</option>
          </select>
        </div>
      </div>

      {/* Notes */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
        <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>Notes (optional)</label>
        <textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          rows={2}
          placeholder="Any special notes about this profile"
          style={{ ...inputStyle, resize: "vertical" as const }}
        />
      </div>

      {errors.non_field_errors && (
        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.8rem", color: "#E8A0A0" }}>{errors.non_field_errors[0]}</p>
      )}

      <div style={{ display: "flex", gap: "0.75rem" }}>
        <button
          type="submit"
          disabled={loading || Object.keys(localErrors).length > 0}
          className="btn-gold"
          style={{ flex: 1, border: "none", cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1, textAlign: "center" }}
        >
          {loading ? "Saving..." : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className="btn-outline" style={{ flex: 1, cursor: "pointer", background: "none" }}>
          Cancel
        </button>
      </div>
    </form>
  );
}