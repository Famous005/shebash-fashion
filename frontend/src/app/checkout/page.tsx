"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import AddressCard from "@/components/account/AddressCard";
import AddressForm from "@/components/account/AddressForm";
import { api } from "@/lib/api";
import { Address, AddressPayload, PaginatedResponse, Order } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { CartProductItem, CartServiceItem } from "@/lib/cart";
import { formatNaira } from "@/lib/format";

type PaymentMethod = "paystack" | "manual_bank_transfer";

export default function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const { items, subtotalNgn, clearCart } = useCart();
  const router = useRouter();

  const [addresses,     setAddresses]     = useState<Address[]>([]);
  const [addrLoading,   setAddrLoading]   = useState(true);
  const [selectedAddr,  setSelectedAddr]  = useState<Address | null>(null);
  const [showAddForm,   setShowAddForm]   = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("paystack");
  const [notes,         setNotes]         = useState("");
  const [submitting,    setSubmitting]    = useState(false);
  const [error,         setError]         = useState<string | null>(null);
  const [orderPlaced,   setOrderPlaced]   = useState(false);

  const fetchAddresses = useCallback(async () => {
    setAddrLoading(true);
    try {
      const data = await api.get<PaginatedResponse<Address>>("/addresses/", true);
      setAddresses(data.results);
      const def = data.results.find(a => a.is_default) ?? data.results[0];
      if (def) setSelectedAddr(def);
    } catch {
      setError("Could not load addresses.");
    } finally {
      setAddrLoading(false);
    }
  }, []);

  useEffect(() => {
    if (orderPlaced) return; // don't redirect away once checkout has succeeded
    if (!authLoading && !user) { router.push("/auth/login"); return; }
    if (!authLoading && items.length === 0) { router.push("/cart"); return; }
    if (user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchAddresses();
    }
  }, [user, authLoading, items.length, router, fetchAddresses, orderPlaced]);

  async function handleAddAddress(payload: AddressPayload) {
    const addr = await api.post<Address>("/addresses/", payload, true);
    await fetchAddresses();
    setSelectedAddr(addr);
    setShowAddForm(false);
  }

  async function handlePlaceOrder() {
    if (!selectedAddr) {
      setError("Please select a delivery address.");
      return;
    }
    setSubmitting(true);
    setError(null);

    const productItems = items.filter((i): i is CartProductItem => i.kind === "product");
    const serviceItems = items.filter((i): i is CartServiceItem => i.kind === "service");

    const payload: Record<string, unknown> = {
      address_id: selectedAddr.id,
      payment_method: paymentMethod,
      ...(notes ? { customer_notes: notes } : {}),
    };
    if (productItems.length > 0) {
      payload.items = productItems.map(i => ({ product_variant_id: i.variant_id, quantity: i.quantity }));
    }
    if (serviceItems.length > 0) {
      payload.service_items = serviceItems.map(i => ({
        service_id: i.service_id,
        ...(i.embellishment_service_id ? { embellishment_service_id: i.embellishment_service_id } : {}),
        fabric_source: i.fabric_source,
        ...(i.embellishment_placement ? { embellishment_placement: i.embellishment_placement } : {}),
        ...(i.stone_or_bead_color ? { stone_or_bead_color: i.stone_or_bead_color } : {}),
        ...(i.special_instructions ? { special_instructions: i.special_instructions } : {}),
        ...(i.measurement_profile_id ? { measurement_profile_id: i.measurement_profile_id } : {}),
      }));
    }

    try {
      const order = await api.post<Order>("/orders/", payload, true);
      setOrderPlaced(true);
      clearCart();
      router.push(`/orders/${order.order_reference}`);
    } catch (err) {
      const e = err as { error?: string; items?: string };
      setError(e.error ?? e.items ?? "Could not place order. Please check your details and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const productItems = items.filter((i): i is CartProductItem => i.kind === "product");
  const serviceItems = items.filter((i): i is CartServiceItem => i.kind === "service");

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: "4.5rem", backgroundColor: "#000000", minHeight: "100vh" }}>
        <div style={{ maxWidth: "52rem", margin: "0 auto", padding: "3rem 1.5rem 5rem" }}>
          <span className="gold-rule" style={{ marginBottom: "1.25rem" }} />
          <h1 className="font-serif" style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)", fontWeight: 500, color: "#FFFFFF", marginBottom: "2rem" }}>
            Checkout
          </h1>

          {error && (
            <div style={{ marginBottom: "1.5rem", padding: "0.75rem 1rem", backgroundColor: "rgba(123,28,46,0.15)", border: "1px solid rgba(123,28,46,0.4)", fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#E8A0A0" }}>
              {error}
            </div>
          )}

          <section style={{ marginBottom: "2.5rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h2 className="font-serif" style={{ fontSize: "1.2rem", fontWeight: 500, color: "#FFFFFF" }}>Delivery Address</h2>
              {!showAddForm && (
                <button type="button" onClick={() => setShowAddForm(true)} style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "#C9A84C", background: "none", border: "none", cursor: "pointer" }}>
                  + Add New
                </button>
              )}
            </div>

            {showAddForm ? (
              <div style={{ padding: "1.5rem", backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.15)" }}>
                <AddressForm onSubmit={handleAddAddress} onCancel={() => setShowAddForm(false)} />
              </div>
            ) : addrLoading ? (
              <div style={{ height: "6rem", backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.08)" }} />
            ) : addresses.length === 0 ? (
              <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "rgba(255,255,255,0.4)" }}>
                No addresses saved. Add one to continue.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {addresses.map(addr => (
                  <AddressCard
                    key={addr.id}
                    address={addr}
                    selected={selectedAddr?.id === addr.id}
                    onSelect={setSelectedAddr}
                    onEdit={() => {}}
                    onDelete={() => {}}
                    hideActions
                  />
                ))}
              </div>
            )}
          </section>

          <section style={{ marginBottom: "2.5rem" }}>
            <h2 className="font-serif" style={{ fontSize: "1.2rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "1rem" }}>Payment Method</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              {(["paystack", "manual_bank_transfer"] as PaymentMethod[]).map(method => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  style={{
                    padding: "1rem", textAlign: "left", cursor: "pointer",
                    backgroundColor: paymentMethod === method ? "rgba(201,168,76,0.1)" : "#0A0A0A",
                    border: `1px solid ${paymentMethod === method ? "#C9A84C" : "rgba(201,168,76,0.15)"}`,
                    fontFamily: "var(--font-sans)", color: "#FFFFFF", fontSize: "0.85rem",
                  }}
                >
                  {method === "paystack" ? "Pay with Card (Paystack)" : "Manual Bank Transfer"}
                </button>
              ))}
            </div>
          </section>

          <section style={{ marginBottom: "2.5rem" }}>
            <h2 className="font-serif" style={{ fontSize: "1.2rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "1rem" }}>Order Notes (optional)</h2>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={3}
              style={{ backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.2)", color: "#FFF", fontFamily: "var(--font-sans)", fontSize: "0.85rem", padding: "0.7rem 0.9rem", width: "100%", resize: "vertical" }}
              placeholder="Anything we should know about this order"
            />
          </section>

          <section style={{ borderTop: "1px solid rgba(201,168,76,0.15)", paddingTop: "1.5rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <h2 className="font-serif" style={{ fontSize: "1.2rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "0.5rem" }}>Order Summary</h2>
            {productItems.map(i => (
              <div key={i.variant_id} style={{ display: "flex", justifyContent: "space-between", fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.6)" }}>
                <span>{i.product_name} ({i.variant_label}) × {i.quantity}</span>
                <span>{formatNaira(parseFloat(i.unit_price_ngn) * i.quantity)}</span>
              </div>
            ))}
            {serviceItems.map(i => (
              <div key={i.local_id} style={{ display: "flex", justifyContent: "space-between", fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.6)" }}>
                <span>{i.service_name}{i.embellishment_name ? ` + ${i.embellishment_name}` : ""}</span>
                <span>{formatNaira(i.unit_price_ngn)}</span>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", paddingTop: "0.75rem", borderTop: "1px solid rgba(201,168,76,0.1)" }}>
              <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.9rem", color: "rgba(255,255,255,0.6)" }}>Estimated Subtotal</span>
              <span className="font-serif" style={{ fontSize: "1.3rem", fontWeight: 500, color: "#C9A84C" }}>{formatNaira(subtotalNgn)}</span>
            </div>
            <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "rgba(255,255,255,0.3)" }}>
              Shipping fee and final wholesale pricing (if applicable) are calculated by the server and shown on the next screen.
            </p>

            <button
              type="button"
              onClick={handlePlaceOrder}
              disabled={submitting || !selectedAddr}
              className="btn-gold"
              style={{ border: "none", cursor: submitting ? "not-allowed" : "pointer", opacity: submitting ? 0.7 : 1, textAlign: "center", marginTop: "0.5rem" }}
            >
              {submitting ? "Placing Order..." : "Place Order"}
            </button>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}