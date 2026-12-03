import { MeasurementProfile } from "@/lib/types";
import { MEASUREMENT_FIELDS } from "@/lib/measurementBounds";

interface MeasurementCardProps {
  profile:  MeasurementProfile;
  onEdit:   (p: MeasurementProfile) => void;
  onDelete: (id: number) => void;
}

const FIT_LABELS: Record<string, string> = {
  snug_fitted: "Snug Fitted",
  standard_tailored: "Standard Tailored",
  loose_flowing: "Loose Flowing",
};

export default function MeasurementCard({ profile, onEdit, onDelete }: MeasurementCardProps) {
  const filledFields = MEASUREMENT_FIELDS.filter(f => (profile as unknown as Record<string, unknown>)[f.key]);

  return (
    <div style={{ backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.15)", padding: "1.25rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h3 className="font-serif" style={{ fontSize: "1.05rem", fontWeight: 500, color: "#FFFFFF" }}>
            {profile.profile_label}
          </h3>
          <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "rgba(255,255,255,0.35)", marginTop: "0.2rem" }}>
            {FIT_LABELS[profile.fit_preference] ?? profile.fit_preference}
          </p>
        </div>
        {profile.appointment_datetime && (
          <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.65rem", backgroundColor: "rgba(201,168,76,0.12)", color: "#C9A84C", padding: "0.15rem 0.5rem", border: "1px solid rgba(201,168,76,0.3)" }}>
            Appointment Booked
          </span>
        )}
      </div>

      {filledFields.length > 0 ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(5.5rem, 1fr))", gap: "0.5rem" }}>
          {filledFields.map(f => (
            <div key={f.key}>
              <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.65rem", color: "rgba(255,255,255,0.35)" }}>{f.label}</p>
              <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "#C9A84C" }}>
                {(profile as unknown as Record<string, string>)[f.key]}&quot;
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.3)" }}>
          No measurements entered yet.
        </p>
      )}

      {profile.notes && (
        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.5)", fontStyle: "italic" }}>
          &quot;{profile.notes}&quot;
        </p>
      )}

      <div style={{ display: "flex", gap: "1rem", marginTop: "0.25rem" }}>
        <button onClick={() => onEdit(profile)} style={{ fontFamily: "var(--font-sans)", fontSize: "0.75rem", color: "#C9A84C", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
          Edit
        </button>
        <button onClick={() => onDelete(profile.id)} style={{ fontFamily: "var(--font-sans)", fontSize: "0.75rem", color: "rgba(255,255,255,0.3)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
          Delete
        </button>
      </div>
    </div>
  );
}