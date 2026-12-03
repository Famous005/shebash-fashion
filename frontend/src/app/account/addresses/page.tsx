"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import AddressCard from "@/components/account/AddressCard";
import AddressForm from "@/components/account/AddressForm";
import { api } from "@/lib/api";
import { Address, AddressPayload, PaginatedResponse } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";

type Mode = "list" | "add" | "edit";

export default function AddressesPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [mode,      setMode]      = useState<Mode>("list");
  const [editing,   setEditing]   = useState<Address | null>(null);
  const [error,     setError]     = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth/login");
      return;
    }
    if (user) fetchAddresses();
  }, [user, authLoading, router]);

  async function fetchAddresses() {
    setLoading(true);
    try {
      const data = await api.get<PaginatedResponse<Address>>("/addresses/", true);
      setAddresses(data.results);
    } catch {
      setError("Could not load addresses.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd(payload: AddressPayload) {
    await api.post<Address>("/addresses/", payload, true);
    await fetchAddresses();
    setMode("list");
  }

  async function handleEdit(payload: AddressPayload) {
    if (!editing) return;
    await api.patch<Address>(`/addresses/${editing.id}/`, payload, true);
    await fetchAddresses();
    setMode("list");
    setEditing(null);
  }

  async function handleDelete(id: number) {
    try {
      await api.delete(`/addresses/${id}/`, true);
      setAddresses(prev => prev.filter(a => a.id !== id));
    } catch (err) {
      const e = err as { message?: string; error?: string };
      setError(e.message ?? e.error ?? "Could not delete address.");
    }
  }

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: "4.5rem", backgroundColor: "#000000", minHeight: "100vh" }}>
        <div style={{ maxWidth: "52rem", margin: "0 auto", padding: "3rem 1.5rem 5rem" }}>
          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "2rem" }}>
            <div>
              <span className="gold-rule" style={{ marginBottom: "1rem" }} />
              <h1 className="font-serif" style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)", fontWeight: 500, color: "#FFFFFF" }}>
                Delivery Addresses
              </h1>
            </div>
            {mode === "list" && (
              <button onClick={() => setMode("add")} className="btn-outline" style={{ fontSize: "0.82rem", cursor: "pointer", background: "none" }}>
                Add New
              </button>
            )}
          </div>

          {error && (
            <div style={{ marginBottom: "1.5rem", padding: "0.75rem 1rem", backgroundColor: "rgba(123,28,46,0.15)", border: "1px solid rgba(123,28,46,0.4)", fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#E8A0A0" }}>
              {error}
              <button onClick={() => setError(null)} style={{ marginLeft: "1rem", background: "none", border: "none", color: "#E8A0A0", cursor: "pointer", fontSize: "0.82rem" }}>Dismiss</button>
            </div>
          )}

          {mode === "add" && (
            <div style={{ marginBottom: "2rem", padding: "1.5rem", backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.15)" }}>
              <h2 className="font-serif" style={{ fontSize: "1.2rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "1.25rem" }}>New Address</h2>
              <AddressForm onSubmit={handleAdd} onCancel={() => setMode("list")} />
            </div>
          )}

          {mode === "edit" && editing && (
            <div style={{ marginBottom: "2rem", padding: "1.5rem", backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.15)" }}>
              <h2 className="font-serif" style={{ fontSize: "1.2rem", fontWeight: 500, color: "#FFFFFF", marginBottom: "1.25rem" }}>Edit Address</h2>
              <AddressForm
                initial={editing}
                onSubmit={handleEdit}
                onCancel={() => { setMode("list"); setEditing(null); }}
                submitLabel="Update Address"
              />
            </div>
          )}

          {/* Address list */}
          {loading ? (
            <div style={{ display: "grid", gap: "1rem" }}>
              {[1, 2].map(i => (
                <div key={i} style={{ height: "9rem", backgroundColor: "#0A0A0A", border: "1px solid rgba(201,168,76,0.08)" }} />
              ))}
            </div>
          ) : addresses.length === 0 && mode === "list" ? (
            <div style={{ padding: "3rem", textAlign: "center", border: "1px solid rgba(201,168,76,0.1)" }}>
              <p style={{ fontFamily: "var(--font-sans)", color: "rgba(255,255,255,0.4)", fontSize: "0.9rem" }}>
                No delivery addresses saved yet.
              </p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "1rem" }}>
              {addresses.map(addr => (
                <AddressCard
                  key={addr.id}
                  address={addr}
                  onEdit={a => { setEditing(a); setMode("edit"); }}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}