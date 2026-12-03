"use client";

import { useEffect, useState, useMemo } from "react";
import { api } from "@/lib/api";
import { AppointmentSettings, AppointmentSlotsResponse, AppointmentSlot } from "@/lib/types";

interface AppointmentSlotPickerProps {
  selectedSlot: string | null;
  onSelectSlot: (datetime: string) => void;
}

function formatDateLabel(d: Date): string {
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function toISODate(d: Date): string {
  return d.toISOString().split("T")[0];
}

function formatSlotTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" });
}

export default function AppointmentSlotPicker({ selectedSlot, onSelectSlot }: AppointmentSlotPickerProps) {
  const [settings,    setSettings]    = useState<AppointmentSettings | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [slots,       setSlots]       = useState<AppointmentSlot[]>([]);
  const [loadingDay,  setLoadingDay]  = useState(false);
  const [error,       setError]       = useState<string | null>(null);

  useEffect(() => {
    api.get<AppointmentSettings>("/measurements/appointment-settings/")
      .then(setSettings)
      .catch(() => setError("Could not load appointment settings."));
  }, []);

  const availableDays = useMemo(() => {
    if (!settings) return [];
    const days: Date[] = [];
    const today = new Date();
    for (let i = 0; i < settings.booking_window_days; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      if (settings.days_open.includes(d.getDay())) days.push(d);
    }
    return days;
  }, [settings]);

  async function selectDay(date: Date) {
    const iso = toISODate(date);
    setSelectedDay(iso);
    setLoadingDay(true);
    setError(null);
    try {
      const data = await api.get<AppointmentSlotsResponse>(`/measurements/appointment-slots/?date=${iso}`);
      setSlots(data.slots);
    } catch {
      setError("Could not load slots for this date.");
      setSlots([]);
    } finally {
      setLoadingDay(false);
    }
  }

  if (!settings) {
    return <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "rgba(255,255,255,0.4)" }}>Loading appointment availability...</p>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* Day selector — horizontal scroll */}
      <div>
        <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)", marginBottom: "0.6rem" }}>
          Select a date
        </p>
        <div style={{ display: "flex", gap: "0.5rem", overflowX: "auto", paddingBottom: "0.5rem" }}>
          {availableDays.map(d => {
            const iso = toISODate(d);
            const isSelected = selectedDay === iso;
            return (
            <button
                key={iso}
                type="button"
                onClick={() => selectDay(d)}
                style={{
                  flexShrink: 0,
                  fontFamily: "var(--font-sans)",
                  fontSize: "0.78rem",
                  padding: "0.5rem 0.9rem",
                  border: `1px solid ${isSelected ? "#C9A84C" : "rgba(201,168,76,0.2)"}`,
                  backgroundColor: isSelected ? "#C9A84C" : "transparent",
                  color: isSelected ? "#000" : "rgba(255,255,255,0.7)",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {formatDateLabel(d)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Slot grid */}
      {selectedDay && (
        <div>
          <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.78rem", color: "rgba(255,255,255,0.6)", marginBottom: "0.6rem" }}>
            Available times
          </p>
          {loadingDay ? (
            <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.35)" }}>Loading...</p>
          ) : error ? (
            <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "#E8A0A0" }}>{error}</p>
          ) : slots.filter(s => s.available).length === 0 ? (
            <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.82rem", color: "rgba(255,255,255,0.35)" }}>
              No available slots on this date. Try another day.
            </p>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(5.5rem, 1fr))", gap: "0.5rem" }}>
              {slots.filter(s => s.available).map(slot => {
                const isSelected = selectedSlot === slot.datetime;
                return (
                <button
                    key={slot.datetime}
                    type="button"
                    onClick={() => onSelectSlot(slot.datetime)}
                    style={{
                      fontFamily: "var(--font-sans)",
                      fontSize: "0.82rem",
                      padding: "0.6rem",
                      border: `1px solid ${isSelected ? "#C9A84C" : "rgba(201,168,76,0.2)"}`,
                      backgroundColor: isSelected ? "#C9A84C" : "transparent",
                      color: isSelected ? "#000" : "rgba(255,255,255,0.75)",
                      cursor: "pointer",
                    }}
                  >
                    {formatSlotTime(slot.datetime)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}