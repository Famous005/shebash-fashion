"use client";

import { useEffect, useState, useMemo } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ServiceCard from "@/components/services/ServiceCard";
import QuoteCalculator from "@/components/services/QuoteCalculator";
import CategoryFilter from "@/components/shop/CategoryFilter";
import { api } from "@/lib/api";
import { Service, PaginatedResponse, ServiceType } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";

const TYPE_FILTER_LABELS: Record<string, string> = {
  All:            "All",
  bespoke_sewing: "Bespoke Sewing",
  stoning:        "Cloth Stoning",
  beadwork:       "Beadwork",
};

export default function ServicesPage() {
  const { user } = useAuth();

  const [services,    setServices]    = useState<Service[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);
  const [activeType,  setActiveType]  = useState("All");
  const [quoteTarget, setQuoteTarget] = useState<Service | null>(null);

  const isWholesaleBuyer = user?.is_wholesale_buyer ?? false;

  useEffect(() => {
    api.get<PaginatedResponse<Service>>("/services/")
      .then(data => setServices(data.results))
      .catch(() => setError("Could not load services."))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() =>
    activeType === "All"
      ? services
      : services.filter(s => s.service_type === (activeType as ServiceType)),
    [services, activeType]
  );

  // Embellishments for add-on selector in quote calculator
  const embellishments = useMemo(() =>
    services.filter(s => s.service_type === "stoning" || s.service_type === "beadwork"),
    [services]
  );

  const typeCategories = ["bespoke_sewing", "stoning", "beadwork"];

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: "4.5rem", backgroundColor: "#000000", minHeight: "100vh" }}>
        {/* Page header */}
        <section style={{ backgroundColor: "#000000", padding: "4rem 1.5rem 3rem", borderBottom: "1px solid rgba(201,168,76,0.12)" }}>
          <div style={{ maxWidth: "72rem", margin: "0 auto" }}>
            <span className="gold-rule" style={{ marginBottom: "1.25rem" }} />
            <h1 className="font-serif" style={{ fontSize: "clamp(2rem, 4vw, 3rem)", fontWeight: 500, color: "#FFFFFF", marginBottom: "0.75rem" }}>
              Our Services
            </h1>
            <p className="font-sans" style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.95rem", maxWidth: "52ch" }}>
              Bespoke sewing, cloth stoning, and beadwork embellishment — crafted in Bida, Niger State.
              Use the quote calculator to get an instant price estimate.
            </p>
          </div>
        </section>

        {/* Services grid */}
        <section style={{ backgroundColor: "#000000", padding: "3rem 1.5rem 5rem" }}>
          <div style={{ maxWidth: "72rem", margin: "0 auto" }}>
            {/* Type filter */}
            <CategoryFilter
              categories={typeCategories.map(t => TYPE_FILTER_LABELS[t] ?? t)}
              active={TYPE_FILTER_LABELS[activeType] ?? activeType}
              onChange={label => {
                const type = Object.entries(TYPE_FILTER_LABELS).find(([, v]) => v === label)?.[0] ?? "All";
                setActiveType(type);
              }}
            />

            {error && (
              <p style={{ fontFamily: "var(--font-sans)", color: "#E8A0A0", fontSize: "0.85rem", marginBottom: "1.5rem" }}>{error}</p>
            )}

            {loading ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%,16rem),1fr))", gap: "1px", backgroundColor: "rgba(201,168,76,0.08)" }}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} style={{ height: "14rem", backgroundColor: "#0A0A0A" }} />
                ))}
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%,16rem),1fr))", gap: "1px", backgroundColor: "rgba(201,168,76,0.08)" }}>
                {filtered.map(service => (
                  <ServiceCard
                    key={service.id}
                    service={service}
                    isWholesaleBuyer={isWholesaleBuyer}
                    onGetQuote={setQuoteTarget}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />

      {/* Quote calculator modal */}
      {quoteTarget && (
        <QuoteCalculator
          service={quoteTarget}
          embellishments={embellishments}
          onClose={() => setQuoteTarget(null)}
        />
      )}
    </>
  );
}