"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import PaystackButton from "@/components/orders/PaystackButton";
import ManualTransferForm from "@/components/orders/ManualTransferForm";
import { api } from "@/lib/api";
import { Order } from "@/lib/types";
import { formatNaira } from "@/lib/format";

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "Awaiting Payment",
  deposit_paid: "Awaiting Verification",
  paid: "Paid",
  failed: "Payment Failed",
  refunded: "Refunded",
};

export default function OrderConfirmationPage() {
  const { reference } = useParams<{ reference: string }>();
  const [order,   setOrder]   = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  function refetch() {
    if (!reference) return;
    api.get<Order>(`/orders/${reference}/`, true)
      .then(setOrder)
      .catch(() => setError("Could not load this order."))
      .finally(() => setLoading(false));
  }

  useEffect(refetch, [reference]);

  const paymentPending = order?.payment_status === "pending";
  const shippingBlocked = order?.shipping_zone === "international" && order?.shipping_fee_pending;

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: "4.5rem", backgroundColor: "#000000", minHeight: "100vh" }}>
        <div style={{ maxWidth: "36rem", margin: "0 auto", padding: "4rem 1.5rem 5rem" }}>
          {loading ? (
            <p style={{ fontFamily: "var(--font-sans)", color: "rgba(255,255,255,0.4)", textAlign: "center" }}>Loading order...</p>
          ) : error || !order ? (
            <p style={{ fontFamily: "var(--font-sans)", color: "#E8A0A0", textAlign: "center" }}>{error ?? "Order not found."}</p>
          ) : (
            <>
              <div style={{ textAlign: "center", marginBottom: "2rem" }}>
                <span className="gold-rule" style={{ margin: "0 auto 1.5rem" }} />
                <h1 className="font-serif" style={{ fontSize: "1.8rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "0.5rem" }}>Order Placed</h1>
                <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "rgba(255,255,255,0.5)" }}>
                  Reference: <span style={{ color: "#C9A84C" }}>{order.order_reference}</span>
                </p>
              </div>

              {/* Summary */}
              <div style={{ backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.15)", padding: "1.5rem", display: "flex", flexDirection: "column", gap: "0.6rem", marginBottom: "2rem" }}>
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
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.25rem" }}>
                  <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.4)" }}>Payment Status</span>
                  <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: order.payment_status === "paid" ? "#8FBF8F" : "#E8C97A" }}>
                    {PAYMENT_STATUS_LABELS[order.payment_status] ?? order.payment_status}
                  </span>
                </div>
              </div>

              {/* Service items — delivery date note */}
              {order.service_items.length > 0 && (
                <div style={{ marginBottom: "2rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {order.service_items.map(item => (
                    <div key={item.id} style={{ backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.1)", padding: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "#FFFFFF" }}>
                          {item.service.name}{item.embellishment_service ? ` + ${item.embellishment_service.name}` : ""}
                        </p>
                        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.75rem", color: "rgba(255,255,255,0.4)", marginTop: "0.2rem" }}>
                          {item.promised_delivery_date
                            ? `Delivery: ${new Date(item.promised_delivery_date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`
                            : "Date confirmed after payment"}
                        </p>
                      </div>
                      <span className="font-serif" style={{ fontSize: "1rem", color: "#C9A84C" }}>{formatNaira(item.agreed_price_ngn)}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Payment section */}
              {shippingBlocked ? (
                <div style={{ padding: "1.25rem", border: "1px solid rgba(232,201,122,0.3)", backgroundColor: "rgba(232,201,122,0.08)", textAlign: "center" }}>
                  <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "#E8C97A" }}>
                    This is an international order. Shipping will be confirmed by the shop before you can pay — we will be in touch.
                  </p>
                </div>
              ) : paymentPending ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  {order.payment_method === "paystack" ? (
                    <PaystackButton orderReference={order.order_reference} />
                  ) : (
                    <ManualTransferForm
                      orderReference={order.order_reference}
                      totalNgn={order.total_ngn}
                      onSuccess={refetch}
                    />
                  )}
                </div>
              ) : order.payment_status === "deposit_paid" ? (
                <div style={{ padding: "1.25rem", border: "1px solid rgba(232,201,122,0.3)", backgroundColor: "rgba(232,201,122,0.08)", textAlign: "center" }}>
                  <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "#E8C97A" }}>
                    Your receipt has been received and is awaiting verification by our team.
                  </p>
                </div>
              ) : order.payment_status === "paid" ? (
                <div style={{ padding: "1.25rem", border: "1px solid rgba(143,191,143,0.3)", backgroundColor: "rgba(143,191,143,0.08)", textAlign: "center" }}>
                  <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "#8FBF8F" }}>
                    Payment confirmed. Thank you for your order!
                  </p>
                </div>
              ) : null}
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}