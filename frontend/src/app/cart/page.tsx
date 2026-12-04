"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useCart } from "@/context/CartContext";
import { CartProductItem, CartServiceItem } from "@/lib/cart";
import { formatNaira } from "@/lib/format";

export default function CartPage() {
  const { items, subtotalNgn, updateProductQuantity, removeProduct, removeService } = useCart();
  const router = useRouter();

  const productItems = items.filter((i): i is CartProductItem => i.kind === "product");
  const serviceItems = items.filter((i): i is CartServiceItem => i.kind === "service");

  const rowStyle: React.CSSProperties = {
    backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.15)", padding: "1.25rem",
    display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap",
  };

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: "4.5rem", backgroundColor: "#000000", minHeight: "100vh" }}>
        <div style={{ maxWidth: "52rem", margin: "0 auto", padding: "3rem 1.5rem 5rem" }}>
          <span className="gold-rule" style={{ marginBottom: "1.25rem" }} />
          <h1 className="font-serif" style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)", fontWeight: 500, color: "#FFFFFF", marginBottom: "2rem" }}>
            Your Cart
          </h1>

          {items.length === 0 ? (
            <div style={{ padding: "3rem", textAlign: "center", border: "1px solid rgba(201,168,76,0.1)" }}>
              <p style={{ fontFamily: "var(--font-sans)", color: "rgba(255,255,255,0.4)", fontSize: "0.9rem", marginBottom: "1.5rem" }}>
                Your cart is empty.
              </p>
              <Link href="/shop" className="btn-outline" style={{ fontSize: "0.82rem" }}>Browse the Shop</Link>
            </div>
          ) : (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem", marginBottom: "2rem" }}>
                {productItems.map(item => (
                  <div key={item.variant_id} style={rowStyle}>
                    <div>
                      <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.68rem", color: "#C9A84C", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "0.3rem" }}>Product</p>
                      <Link href={`/shop/${item.product_slug}`} style={{ fontFamily: "var(--font-serif)", fontSize: "1.05rem", color: "#FFFFFF", textDecoration: "none" }}>
                        {item.product_name}
                      </Link>
                      <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.4)", marginTop: "0.2rem" }}>{item.variant_label}</p>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.5rem" }}>
                      <span className="font-serif" style={{ fontSize: "1.1rem", color: "#C9A84C" }}>
                        {formatNaira(parseFloat(item.unit_price_ngn) * item.quantity)}
                      </span>
                      <div style={{ display: "flex", border: "1px solid rgba(201,168,76,0.25)" }}>
                        <button type="button" onClick={() => updateProductQuantity(item.variant_id, item.quantity - 1)} style={{ width: "1.8rem", background: "none", border: "none", color: "#C9A84C", cursor: "pointer" }}>−</button>
                        <span style={{ width: "2rem", textAlign: "center", lineHeight: "1.8rem", color: "#FFF", fontFamily: "var(--font-sans)", fontSize: "0.82rem" }}>{item.quantity}</span>
                        <button type="button" onClick={() => updateProductQuantity(item.variant_id, item.quantity + 1)} style={{ width: "1.8rem", background: "none", border: "none", color: "#C9A84C", cursor: "pointer" }}>+</button>
                      </div>
                      <button type="button" onClick={() => removeProduct(item.variant_id)} style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "rgba(255,255,255,0.3)", background: "none", border: "none", cursor: "pointer" }}>Remove</button>
                    </div>
                  </div>
                ))}

                {serviceItems.map(item => (
                  <div key={item.local_id} style={rowStyle}>
                    <div>
                      <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.68rem", color: "#C9A84C", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "0.3rem" }}>Service</p>
                      <p style={{ fontFamily: "var(--font-serif)", fontSize: "1.05rem", color: "#FFFFFF" }}>{item.service_name}</p>
                      {item.embellishment_name && (
                        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.4)", marginTop: "0.2rem" }}>+ {item.embellishment_name}</p>
                      )}
                      {item.measurement_profile_label && (
                        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "rgba(255,255,255,0.3)", marginTop: "0.2rem" }}>Measurements: {item.measurement_profile_label}</p>
                      )}
                      <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "rgba(255,255,255,0.3)" }}>Est. {item.estimated_days} day{item.estimated_days !== 1 ? "s" : ""}</p>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.5rem" }}>
                      <span className="font-serif" style={{ fontSize: "1.1rem", color: "#C9A84C" }}>{formatNaira(item.unit_price_ngn)}</span>
                      <button type="button" onClick={() => removeService(item.local_id)} style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "rgba(255,255,255,0.3)", background: "none", border: "none", cursor: "pointer" }}>Remove</button>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ borderTop: "1px solid rgba(201,168,76,0.15)", paddingTop: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.9rem", color: "rgba(255,255,255,0.6)" }}>Estimated Subtotal</span>
                  <span className="font-serif" style={{ fontSize: "1.4rem", fontWeight: 500, color: "#C9A84C" }}>{formatNaira(subtotalNgn)}</span>
                </div>
                <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "rgba(255,255,255,0.3)" }}>
                  Shipping and any wholesale pricing are calculated at checkout. Final total shown before payment.
                </p>
                <button type="button" onClick={() => router.push("/checkout")} className="btn-gold" style={{ border: "none", cursor: "pointer", textAlign: "center" }}>
                  Proceed to Checkout
                </button>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}