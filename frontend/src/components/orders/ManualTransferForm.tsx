"use client";

import { useEffect, useState } from "react";
import { getAccessToken } from "@/lib/auth";
import { BankDetails, ManualPaymentResponse } from "@/lib/types";
import { formatNaira } from "@/lib/format";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api";

interface ManualTransferFormProps {
  orderReference: string;
  totalNgn: string;
  onSuccess: (status: string) => void;
}

export default function ManualTransferForm({ orderReference, totalNgn, onSuccess }: ManualTransferFormProps) {
  const [bankDetails, setBankDetails] = useState<BankDetails | null>(null);
  const [bankError,   setBankError]   = useState<string | null>(null);
  const [file,         setFile]        = useState<File | null>(null);
  const [uploading,    setUploading]   = useState(false);
  const [uploadError,  setUploadError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${BASE_URL}/orders/bank-details/`)
      .then(res => {
        if (!res.ok) throw new Error(res.status === 404 ? "No bank account is currently set up." : "Could not load bank details.");
        return res.json();
      })
      .then(setBankDetails)
      .catch((err: Error) => setBankError(err.message));
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) { setFile(null); return; }
    if (f.size > 5 * 1024 * 1024) {
      setUploadError("File must be 5MB or smaller.");
      setFile(null);
      return;
    }
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(f.type)) {
      setUploadError("Only JPG, PNG, WEBP or PDF files are accepted.");
      setFile(null);
      return;
    }
    setUploadError(null);
    setFile(f);
  }

  async function handleUpload() {
    if (!file) {
      setUploadError("Please choose a receipt file first.");
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const token = getAccessToken();
      const formData = new FormData();
      formData.append("proof", file);

      const res = await fetch(`${BASE_URL}/orders/${orderReference}/pay/manual/`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData, // browser sets Content-Type with boundary automatically
      });

      const data = await res.json();
      if (!res.ok) throw data;

      const success = data as ManualPaymentResponse;
      onSuccess(success.payment_status);
    } catch (err) {
      const e = err as { error?: string };
      setUploadError(e.error ?? "Could not upload receipt. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* Bank details */}
      {bankError ? (
        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#E8A0A0" }}>{bankError}</p>
      ) : !bankDetails ? (
        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.4)" }}>Loading bank details...</p>
      ) : (
        <div style={{ backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.15)", padding: "1.25rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.7rem", color: "#C9A84C", letterSpacing: "0.08em", textTransform: "uppercase" }}>Bank Transfer Details</p>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.5)" }}>Bank</span>
            <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#FFFFFF" }}>{bankDetails.bank_name}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.5)" }}>Account Name</span>
            <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#FFFFFF" }}>{bankDetails.account_name}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.5)" }}>Account Number</span>
            <span className="font-serif" style={{ fontSize: "1.1rem", color: "#C9A84C" }}>{bankDetails.account_number}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(201,168,76,0.1)", paddingTop: "0.5rem", marginTop: "0.25rem" }}>
            <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.6)" }}>Amount to Pay</span>
            <span className="font-serif" style={{ fontSize: "1.1rem", color: "#C9A84C" }}>{formatNaira(totalNgn)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.6)" }}>Reference</span>
            <span style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#C9A84C" }}>{orderReference}</span>
          </div>
          <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.72rem", color: "rgba(255,255,255,0.3)", marginTop: "0.25rem" }}>
            Please include your order reference in the transfer narration.
          </p>
        </div>
      )}

      {/* Upload receipt */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
        <label style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)" }}>
          Upload Payment Receipt
        </label>
        <input
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf"
          onChange={handleFileChange}
          style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.7)" }}
        />
        {uploadError && (
          <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.75rem", color: "#E8A0A0" }}>{uploadError}</p>
        )}
        <button
          type="button"
          onClick={handleUpload}
          disabled={uploading || !file}
          className="btn-gold"
          style={{ border: "none", cursor: (uploading || !file) ? "not-allowed" : "pointer", opacity: (uploading || !file) ? 0.6 : 1, textAlign: "center" }}
        >
          {uploading ? "Uploading..." : "Submit Receipt"}
        </button>
      </div>
    </div>
  );
}