"use client";

import { Address } from "@/lib/types";

const ZONE_LABELS: Record<string, string> = {
  bida_local:            "Bida Local",
  minna_abuja_corridor:  "Minna / Abuja Corridor",
  nigeria_nationwide:    "Nigeria Nationwide",
  international:         "International",
};

interface AddressCardProps {
  address:   Address;
  onEdit:    (address: Address) => void;
  onDelete:  (id: number) => void;
  selected?: boolean;
  onSelect?: (address: Address) => void;
  hideActions?: boolean;
}

export default function AddressCard({
  address,
  onEdit,
  onDelete,
  selected,
  onSelect,
  hideActions,
}: AddressCardProps) {
  return (
    <div
      style={{
        backgroundColor: "#0A0A0A",
        border:          `1px solid ${selected ? "#C9A84C" : "rgba(201,168,76,0.15)"}`,
        padding:         "1.25rem",
        display:         "flex",
        flexDirection:   "column",
        gap:             "0.5rem",
        cursor:          onSelect ? "pointer" : "default",
        transition:      "border-color 0.2s ease",
      }}
      onClick={() => onSelect?.(address)}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={e => e.key === "Enter" && onSelect?.(address)}
    >
      {/* Header row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", fontWeight: 500, color: "#C9A84C", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            {address.label}
          </span>
          {address.is_default && (
            <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.65rem", backgroundColor: "rgba(201,168,76,0.12)", color: "#C9A84C", padding: "0.1rem 0.4rem", border: "1px solid rgba(201,168,76,0.3)" }}>
              Default
            </span>
          )}
        </div>
        <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.7rem", color: "rgba(255,255,255,0.35)", backgroundColor: "rgba(255,255,255,0.05)", padding: "0.15rem 0.5rem" }}>
          {ZONE_LABELS[address.delivery_zone] ?? address.delivery_zone}
        </span>
      </div>

      {/* Address details */}
      <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "#FFFFFF", lineHeight: 1.5 }}>
        {address.recipient_name}
      </p>
      <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.6)", lineHeight: 1.6 }}>
        {address.street_address}<br />
        {address.city}, {address.state_region}<br />
        {address.country_code !== "NG" ? address.country_code : "Nigeria"}
      </p>
      <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.4)" }}>
        {address.recipient_phone}
      </p>

      {/* Actions */}
      {!hideActions && (
        <div style={{ display: "flex", gap: "1rem", marginTop: "0.25rem" }}>
          <button
            onClick={e => { e.stopPropagation(); onEdit(address); }}
            style={{ fontFamily: "var(--font-sans)", fontSize: "0.75rem", color: "#C9A84C", background: "none", border: "none", cursor: "pointer", padding: 0 }}
          >
            Edit
          </button>
          <button
            onClick={e => { e.stopPropagation(); onDelete(address.id); }}
            style={{ fontFamily: "var(--font-sans)", fontSize: "0.75rem", color: "rgba(255,255,255,0.3)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}