"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { api } from "@/lib/api";
import { PaystackVerifyResponse } from "@/lib/types";

type Status = "verifying" | "success" | "failed";

export default function PaymentResultPage() {
  const { reference } = useParams<{ reference: string }>();
  const router = useRouter();

  const [status, setStatus] = useState<Status>("verifying");
  const [result, setResult] = useState<PaystackVerifyResponse | null>(null);
  const [error,  setError]  = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    api.get<PaystackVerifyResponse>(`/orders/${reference}/pay/paystack/verify/`, true)
      .then(data => {
        setResult(data);
        setStatus(data.payment_status === "paid" ? "success" : "failed");
      })
      .catch(() => {
        setError("Could not verify payment. Please check your order status.");
        setStatus("failed");
      });
  }, [reference]);

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: "4.5rem", backgroundColor: "#000000", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "6rem 1.5rem" }}>
        <div style={{ maxWidth: "28rem", textAlign: "center" }}>
          <span className="gold-rule" style={{ margin: "0 auto 1.5rem" }} />

          {status === "verifying" && (
            <>
              <h1 className="font-serif" style={{ fontSize: "1.6rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "1rem" }}>
                Verifying Payment...
              </h1>
              <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "rgba(255,255,255,0.5)" }}>
                Please wait a moment while we confirm your payment with Paystack.
              </p>
            </>
          )}

          {status === "success" && (
            <>
              <h1 className="font-serif" style={{ fontSize: "1.8rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "1rem" }}>
                Payment Successful
              </h1>
              <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.9rem", color: "rgba(255,255,255,0.6)", marginBottom: "2rem" }}>
                Your payment for order <span style={{ color: "#C9A84C" }}>{result?.order_reference}</span> has been confirmed.
              </p>
              <button onClick={() => router.push(`/orders/${reference}`)} className="btn-gold" style={{ border: "none", cursor: "pointer" }}>
                View Order
              </button>
            </>
          )}

          {status === "failed" && (
            <>
              <h1 className="font-serif" style={{ fontSize: "1.8rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "1rem" }}>
                Payment Not Confirmed
              </h1>
              <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.9rem", color: "rgba(255,255,255,0.6)", marginBottom: "2rem" }}>
                {error ?? "We could not confirm this payment yet. If you completed payment, this may update shortly — please check your order page or try again."}
              </p>
              <Link href={`/orders/${reference}`} className="btn-outline" style={{ fontSize: "0.85rem" }}>
                View Order
              </Link>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}