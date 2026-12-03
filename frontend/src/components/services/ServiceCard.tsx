import { Service } from "@/lib/types";
import { formatNaira } from "@/lib/format";

interface ServiceCardProps {
  service:          Service;
  isWholesaleBuyer: boolean;
  onGetQuote:       (service: Service) => void;
}

const TYPE_LABELS: Record<string, string> = {
  bespoke_sewing: "Bespoke Sewing",
  stoning:        "Cloth Stoning",
  beadwork:       "Beadwork",
};

export default function ServiceCard({ service, isWholesaleBuyer, onGetQuote }: ServiceCardProps) {
  const displayPrice =
    isWholesaleBuyer && service.wholesale_price_ngn
      ? formatNaira(service.wholesale_price_ngn)
      : formatNaira(service.base_price_ngn);

  const isWholesalePrice = isWholesaleBuyer && service.wholesale_price_ngn !== null;

  return (
    <article
      style={{
        backgroundColor: "#0A0A0A",
        borderTop:       "2px solid #C9A84C",
        padding:         "1.5rem",
        display:         "flex",
        flexDirection:   "column",
        gap:             "0.6rem",
        height:          "100%",
      }}
    >
      <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.68rem", color: "#C9A84C", letterSpacing: "0.1em", textTransform: "uppercase" }}>
        {TYPE_LABELS[service.service_type] ?? service.service_type}
      </p>

      <h3 className="font-serif" style={{ fontSize: "1.15rem", fontWeight: 500, color: "#FFFFFF", lineHeight: 1.3 }}>
        {service.name}
      </h3>

      <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.55)", lineHeight: 1.65, flexGrow: 1 }}>
        {service.description}
      </p>

      <div style={{ display: "flex", alignItems: "baseline", gap: "0.6rem", marginTop: "0.25rem", flexWrap: "wrap" }}>
        <span className="font-serif" style={{ fontSize: "1.3rem", fontWeight: 500, color: "#C9A84C" }}>
          {displayPrice}
        </span>
        {isWholesalePrice && (
          <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.68rem", color: "rgba(255,255,255,0.35)" }}>
            wholesale · min {service.wholesale_min_qty}
          </span>
        )}
      </div>

      <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "rgba(255,255,255,0.35)" }}>
        Est. {service.estimated_days} day{service.estimated_days !== 1 ? "s" : ""} turnaround
      </p>

      <button
        onClick={() => onGetQuote(service)}
        className="btn-outline"
        style={{ marginTop: "0.5rem", fontSize: "0.78rem", cursor: "pointer", background: "none", textAlign: "center" }}
      >
        Get Quote
      </button>
    </article>
  );
}