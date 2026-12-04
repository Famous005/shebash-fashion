"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { api } from "@/lib/api";
import { Order } from "@/lib/types";
import { formatNaira } from "@/lib/format";

export default function OrderConfirmationPage() {
  const { reference } = useParams<{ reference: string }>();
  const [order,   setOrder]   = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    api.get<Order>(`/orders/${reference}/`, true)
      .then(setOrder)
      .catch(() => setError("Could not load this order."))
      .finally(() => setLoading(false));
  }, [reference]);

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: "4.5rem", backgroundColor: "#000000", minHeight: "100vh" }}>
        <div style={{ maxWidth: "36rem", margin: "0 auto", padding: "4rem 1.5rem 5rem", textAlign: "center" }}>
          {loading ? (
            <p style={{ fontFamily: "var(--font-sans)", color: "rgba(255,255,255,0.4)" }}>Loading order...</p>
          ) : error || !order ? (
            <p style={{ fontFamily: "var(--font-sans)", color: "#E8A0A0" }}>{error ?? "Order not found."}</p>
          ) : (
            <>
              <span className="gold-rule" style={{ margin: "0 auto 1.5rem" }} />
              <h1 className="font-serif" style={{ fontSize: "1.8rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "0.5rem" }}>Order Placed</h1>
              <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "rgba(255,255,255,0.5)", marginBottom: "2rem" }}>
                Reference: <span style={{ color: "#C9A84C" }}>{order.order_reference}</span>
              </p>

              <div style={{ textAlign: "left", backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.15)", padding: "1.5rem", display: "flex", flexDirection: "column", gap: "0.6rem", marginBottom: "2rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.5)" }}>Subtotal</span>
                  <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#FFFFFF" }}>{formatNaira(order.subtotal_ngn)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.5)" }}>
                    Shipping{order.shipping_zone ? ` (${order.shipping_zone.replace(/_/g, " ")})` : ""}
                  </span>
                  <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#FFFFFF" }}>
                    {order.shipping_fee_pending ? "Pending" : formatNaira(order.shipping_fee_ngn)}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(201,168,76,0.1)", paddingTop: "0.6rem" }}>
                  <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.9rem", color: "rgba(255,255,255,0.7)" }}>Total</span>
                  <span className="font-serif" style={{ fontSize: "1.3rem", fontWeight: 500, color: "#C9A84C" }}>{formatNaira(order.total_ngn)}</span>
                </div>
              </div>

                {order.shipping_zone === "international" && order.shipping_fee_pending && (
                <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#E8C97A", marginBottom: "1.5rem" }}>
                  This is an international order — shipping will be confirmed by the shop before payment.
                </p>
              )}

              <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "rgba(255,255,255,0.5)" }}>
                Payment options for this order will be available in the next step of the build.
              </p>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}