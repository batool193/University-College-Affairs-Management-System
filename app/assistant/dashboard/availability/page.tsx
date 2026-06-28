"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import { DAY_LABELS_AR, getArabicDayLabel } from "@/lib/constants";

type AvailabilitySlot = {
  id: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
};

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday"] as const;

export default function AvailabilityPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [day, setDay] = useState("sunday");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("10:00");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  const loadSlots = () =>
    fetch("/api/assistant/availability")
      .then((r) => r.json())
      .then((d) => setSlots(d.slots ?? []))
      .finally(() => setLoading(false));

  useEffect(() => {
    if (!user) return;
    loadSlots();
  }, [user]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (startTime >= endTime) { setError("وقت البداية يجب أن يكون قبل وقت النهاية"); return; }
    setAdding(true);
    setError("");
    try {
      const res = await fetch("/api/assistant/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayOfWeek: day, startTime, endTime }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "حدث خطأ"); return; }
      await loadSlots();
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    await fetch("/api/assistant/availability", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setSlots((prev) => prev.filter((s) => s.id !== id));
  };

  // Group slots by day for display
  const grouped: Record<string, AvailabilitySlot[]> = {};
  for (const s of slots) {
    if (!grouped[s.dayOfWeek]) grouped[s.dayOfWeek] = [];
    grouped[s.dayOfWeek].push(s);
  }

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-teal-900">أوقات التوفر</h1>
      <p className="text-gray-600 text-sm">حدد الأوقات التي تكون متاحاً فيها لمساعدة الطلاب.</p>

      {/* Add new slot */}
      <div className="bg-white border shadow rounded-lg p-5">
        <h2 className="text-lg font-semibold mb-4">إضافة وقت توفر جديد</h2>

        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}

        <form onSubmit={handleAdd} className="flex flex-wrap gap-4 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">اليوم</label>
            <select
              value={day}
              onChange={(e) => setDay(e.target.value)}
              className="border rounded px-3 py-2 bg-white text-sm"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>{DAY_LABELS_AR[d]}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">من</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="border rounded px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">إلى</label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="border rounded px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={adding}
            className="flex items-center gap-2 bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700 transition disabled:opacity-50"
          >
            <Plus size={16} />
            {adding ? "جاري الإضافة..." : "إضافة"}
          </button>
        </form>
      </div>

      {/* Slots list */}
      <div className="bg-white border shadow rounded-lg p-5">
        <h2 className="text-lg font-semibold mb-4">أوقات التوفر المسجلة</h2>

        {loading ? (
          <p className="text-gray-500 text-sm">جاري التحميل...</p>
        ) : slots.length === 0 ? (
          <p className="text-gray-500 text-sm">لم تقم بإضافة أي وقت توفر بعد.</p>
        ) : (
          <div className="space-y-4">
            {DAYS.filter((d) => grouped[d]?.length).map((d) => (
              <div key={d}>
                <h3 className="text-md font-semibold text-teal-800 mb-2">{getArabicDayLabel(d)}</h3>
                <div className="space-y-2">
                  {grouped[d].map((slot) => (
                    <div key={slot.id} className="flex items-center justify-between border rounded-lg px-4 py-3 hover:bg-gray-50 transition">
                      <span className="text-gray-800 text-sm font-medium">
                        {slot.startTime} – {slot.endTime}
                      </span>
                      <button
                        onClick={() => handleDelete(slot.id)}
                        className="text-red-500 hover:text-red-700 transition"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
