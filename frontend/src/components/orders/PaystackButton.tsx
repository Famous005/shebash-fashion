"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { PaystackInitResponse } from "@/lib/types";

interface PaystackButtonProps {
  orderReference: string;
  disabled?: boolean;
}

export default function PaystackButton({ orderReference, disabled }: PaystackButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState<string | null>(null);

  async function handlePay() {
    setLoading(true);
    setError(null);
    try {
      const data = await api.post<PaystackInitResponse>(
        `/orders/${orderReference}/pay/paystack/`,
        {},
        true
      );
      window.location.href = data.authorization_url;
    } catch (err) {
      const e = err as { error?: string };
      setError(e.error ?? "Could not start payment. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
      <button
        type="button"
        onClick={handlePay}
        disabled={disabled || loading}
        className="btn-gold"
        style={{ border: "none", cursor: (disabled || loading) ? "not-allowed" : "pointer", opacity: (disabled || loading) ? 0.6 : 1, textAlign: "center" }}
      >
        {loading ? "Redirecting to Paystack..." : "Pay with Card (Paystack)"}
      </button>
      {error && (
        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "#E8A0A0" }}>{error}</p>
      )}
    </div>
  );
}