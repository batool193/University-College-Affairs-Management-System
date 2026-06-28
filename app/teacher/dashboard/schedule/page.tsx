"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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

export default function TeacherSchedulePage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/teacher/schedule")
      .then((r) => r.json())
      .then((d) => setSchedule(d.schedule ?? []))
      .finally(() => setLoading(false));
  }, [user]);

  // Group by dayOfWeek slug so ordering is deterministic
  const ORDERED_DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday"];
  const days: Record<string, ScheduleEntry[]> = {};
  for (const entry of schedule) {
    if (!days[entry.dayOfWeek]) days[entry.dayOfWeek] = [];
    days[entry.dayOfWeek].push(entry);
  }

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">جدول الدكتور</h1>

      {loading ? (
        <p className="text-gray-500 text-sm">جاري التحميل...</p>
      ) : schedule.length === 0 ? (
        <div className="bg-white border shadow rounded-lg p-5 text-center">
          <p className="text-gray-600 mb-4">لا يوجد جدول دراسي مسجل لك حالياً.</p>
          <Link href="/teacher/dashboard/schedule/upload" className="bg-green-600 text-white px-6 py-3 rounded hover:bg-green-700 transition">
            رفع جدول جديد
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="mb-4">
            <Link href="/teacher/dashboard/schedule/upload" className="bg-blue-600 text-white px-6 py-3 rounded hover:bg-blue-700 transition w-fit">
              رفع جدول جديد
            </Link>
          </div>

          {ORDERED_DAYS.filter((dk) => days[dk]?.length).map((dk) => (
            <div key={dk} className="bg-white border shadow rounded-lg p-5">
              <h2 className="text-xl font-semibold mb-3 text-blue-800">{DAY_LABELS_AR[dk]}</h2>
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
