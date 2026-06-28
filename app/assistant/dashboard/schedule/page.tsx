"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import { DAY_LABELS_AR } from "@/lib/constants";

type ScheduleEntry = {
  id: string;
  dayOfWeek: string;
  dayName: string;
  startTime: string;
  endTime: string;
  room: string | null;
  academicYear: string;
  classSection: string;
  courseName: string | null;
};

export default function AssistantSchedulePage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/assistant/schedule")
      .then((r) => r.json())
      .then((d) => setSchedule(d.schedule ?? []))
      .finally(() => setLoading(false));
  }, [user]);

  const ORDERED_DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday"];
  const days: Record<string, ScheduleEntry[]> = {};
  for (const entry of schedule) {
    if (!days[entry.dayOfWeek]) days[entry.dayOfWeek] = [];
    days[entry.dayOfWeek].push(entry);
  }

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-teal-900">جدولي الدراسي</h1>

      {loading ? (
        <p className="text-gray-500 text-sm">جاري التحميل...</p>
      ) : schedule.length === 0 ? (
        <div className="bg-white border shadow rounded-lg p-5 text-center">
          <p className="text-gray-600">لا يوجد جدول دراسي مسجل لك حالياً.</p>
          <p className="text-gray-500 text-sm mt-2">يتم تعيين الجدول من قِبل الإدارة.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {ORDERED_DAYS.filter((dk) => days[dk]?.length).map((dk) => (
            <div key={dk} className="bg-white border shadow rounded-lg p-5">
              <h2 className="text-xl font-semibold mb-3 text-teal-800">{DAY_LABELS_AR[dk]}</h2>
              <div className="space-y-3">
                {days[dk].map((item) => (
                  <div key={item.id} className="border rounded-lg p-4 shadow-sm hover:shadow transition">
                    <p><span className="font-medium">الوقت:</span> {item.startTime} – {item.endTime}</p>
                    <p><span className="font-medium">المادة:</span> {item.courseName ?? "—"}</p>
                    <p><span className="font-medium">السنة / الشعبة:</span> {item.academicYear} — {item.classSection}</p>
                    {item.room && <p><span className="font-medium">القاعة:</span> {item.room}</p>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
