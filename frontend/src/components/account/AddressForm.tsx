"use client";

import { useState } from "react";
import FormInput from "@/components/ui/FormInput";
import { AddressPayload } from "@/lib/types";

interface AddressFormProps {
  initial?: Partial<AddressPayload>;
  onSubmit: (payload: AddressPayload) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

type FieldErrors = Record<string, string[]>;

const NIGERIAN_STATES = [
  "Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno",
  "Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo",
  "Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa",
  "Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba",
  "Yobe","Zamfara",
];

export default function AddressForm({
  initial = {},
  onSubmit,
  onCancel,
  submitLabel = "Save Address",
}: AddressFormProps) {
  const [label,          setLabel]          = useState(initial.label          ?? "Home");
  const [recipientName,  setRecipientName]  = useState(initial.recipient_name  ?? "");
  const [recipientPhone, setRecipientPhone] = useState(initial.recipient_phone ?? "");
  const [street,         setStreet]         = useState(initial.street_address  ?? "");
  const [city,           setCity]           = useState(initial.city            ?? "");
  const [state,          setState]          = useState(initial.state_region    ?? "");
  const [countryCode,    setCountryCode]    = useState(initial.country_code    ?? "NG");
  const [isDefault,      setIsDefault]      = useState(initial.is_default      ?? false);
  const [errors,         setErrors]         = useState<FieldErrors>({});
  const [loading,        setLoading]        = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    try {
      await onSubmit({
        label,
        recipient_name:  recipientName,
        recipient_phone: recipientPhone,
        street_address:  street,
        city,
        state_region:    state,
        country_code:    countryCode,
        is_default:      isDefault,
      });
    } catch (err) {
      setErrors(err as FieldErrors);
    } finally {
      setLoading(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    backgroundColor: "#0A0A0A",
    border:          "1px solid rgba(201,168,76,0.2)",
    color:           "#FFFFFF",
    fontFamily:      "var(--font-sans)",
    fontSize:        "0.9rem",
    padding:         "0.7rem 0.9rem",
    width:           "100%",
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
        <FormInput label="Label" id="label" value={label}
          onChange={e => setLabel(e.target.value)}
          error={errors.label?.[0]} placeholder="Home / Office / Other" required />
        <FormInput label="Recipient Name" id="recipient_name" value={recipientName}
          onChange={e => setRecipientName(e.target.value)}
          error={errors.recipient_name?.[0]} placeholder="Full name" required />
      </div>

      <FormInput label="Recipient Phone (international format)" id="recipient_phone"
        type="tel" value={recipientPhone}
        onChange={e => setRecipientPhone(e.target.value)}
        error={errors.recipient_phone?.[0]}
        placeholder="+2348012345678" required />

      <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
        <label htmlFor="street" style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>
          Street Address <span style={{ color: "#C9A84C" }}>*</span>
        </label>
        <textarea
          id="street"
          value={street}
          onChange={e => setStreet(e.target.value)}
          required
          rows={2}
          placeholder="House number, street name, nearest landmark"
          style={{ ...inputStyle, resize: "vertical" }}
        />
        {errors.street_address?.[0] && (
          <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "#E8A0A0" }}>
            {errors.street_address[0]}
          </p>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
        <FormInput label="City" id="city" value={city}
          onChange={e => setCity(e.target.value)}
          error={errors.city?.[0]} placeholder="e.g. Bida" required />

        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          <label htmlFor="state" style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>
            State <span style={{ color: "#C9A84C" }}>*</span>
          </label>
          <select
            id="state"
            value={state}
            onChange={e => setState(e.target.value)}
            required
            style={{ ...inputStyle, appearance: "none" }}
          >
            <option value="">Select state</option>
            {NIGERIAN_STATES.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
            <option value="Other">Outside Nigeria</option>
          </select>
          {errors.state_region?.[0] && (
            <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "#E8A0A0" }}>
              {errors.state_region[0]}
            </p>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          <label htmlFor="country" style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>
            Country
          </label>
          <select
            id="country"
            value={countryCode}
            onChange={e => setCountryCode(e.target.value)}
            style={{ ...inputStyle, appearance: "none" }}
          >
            <option value="NG">Nigeria</option>
            <option value="GB">United Kingdom</option>
            <option value="US">United States</option>
            <option value="CA">Canada</option>
            <option value="GH">Ghana</option>
            <option value="ZA">South Africa</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", paddingTop: "1.5rem" }}>
          <input
            id="is_default"
            type="checkbox"
            checked={isDefault}
            onChange={e => setIsDefault(e.target.checked)}
            style={{ width: "1rem", height: "1rem", accentColor: "#C9A84C" }}
          />
          <label htmlFor="is_default" style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.7)", cursor: "pointer" }}>
            Set as default address
          </label>
        </div>
      </div>

      {errors.non_field_errors && (
        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "#E8A0A0" }}>
          {errors.non_field_errors[0]}
        </p>
      )}

      <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
        <button type="submit" disabled={loading} className="btn-gold" style={{ flex: 1, border: "none", cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1 }}>
          {loading ? "Saving..." : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className="btn-outline" style={{ flex: 1, cursor: "pointer", background: "none" }}>
          Cancel
        </button>
      </div>
    </form>
  );
}