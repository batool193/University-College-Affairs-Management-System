"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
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
  courseName: string | null;
  teacherName: string | null;
};

const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday"] as const;

export default function StudentSchedulePage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [mode, setMode] = useState("weekly");
  const [selectedDay, setSelectedDay] = useState("sunday");
  const [entries, setEntries] = useState<ScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/student/schedule")
      .then((r) => r.json())
      .then((d) => setEntries(d.entries ?? []))
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const byDay: Record<string, ScheduleEntry[]> = {};
  for (const e of entries) {
    if (!byDay[e.dayOfWeek]) byDay[e.dayOfWeek] = [];
    byDay[e.dayOfWeek].push(e);
  }

  return (
    <div className="space-y-10">
      <header className="text-right">
        <h1 className="text-3xl font-bold text-blue-900">الجدول الدراسي</h1>
        <p className="text-gray-600 mt-1">جدول الفصل الدراسي الحالي</p>
      </header>

      <div className="flex flex-row-reverse gap-4">
        <select
          className="p-2 border rounded text-right"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
        >
          <option value="weekly">الجدول الأسبوعي</option>
          <option value="daily">الجدول اليومي</option>
        </select>

        {mode === "daily" && (
          <select
            className="p-2 border rounded text-right"
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value)}
          >
            {DAY_KEYS.map((dk) => (
              <option key={dk} value={dk}>
                {DAY_LABELS_AR[dk]}
              </option>
            ))}
          </select>
        )}
      </div>

      {entries.length === 0 ? (
        <p className="text-gray-500 text-right">لا يوجد جدول دراسي للفصل الحالي</p>
      ) : mode === "weekly" ? (
        <WeeklyView byDay={byDay} />
      ) : (
        <DailyView
          entries={byDay[selectedDay] ?? []}
          dayName={DAY_LABELS_AR[selectedDay] ?? selectedDay}
        />
      )}
    </div>
  );
}

function WeeklyView({ byDay }: { byDay: Record<string, ScheduleEntry[]> }) {
  const allRows: ScheduleEntry[] = [];
  for (const dk of ["sunday", "monday", "tuesday", "wednesday", "thursday"]) {
    allRows.push(...(byDay[dk] ?? []));
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-right text-blue-800">الجدول الأسبوعي</h2>
      <div className="overflow-x-auto">
        <table dir="rtl" className="w-full text-right border border-gray-300">
          <thead className="bg-gray-200">
            <tr>
              <th className="p-3 border">اليوم</th>
              <th className="p-3 border">المادة</th>
              <th className="p-3 border">الدكتور</th>
              <th className="p-3 border">الوقت</th>
              <th className="p-3 border">القاعة</th>
            </tr>
          </thead>
          <tbody>
            {allRows.map((e) => (
              <tr key={e.id} className="hover:bg-gray-100 transition">
                <td className="p-3 border">{e.dayName}</td>
                <td className="p-3 border">{e.courseName ?? "—"}</td>
                <td className="p-3 border">{e.teacherName ?? "—"}</td>
                <td className="p-3 border">
                  {e.startTime} – {e.endTime}
                </td>
                <td className="p-3 border">{e.room ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DailyView({ entries, dayName }: { entries: ScheduleEntry[]; dayName: string }) {
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-right text-blue-800">جدول يوم {dayName}</h2>
      {entries.length === 0 ? (
        <p className="text-gray-500 text-right">لا توجد محاضرات هذا اليوم</p>
      ) : (
        entries.map((e) => (
          <div key={e.id} className="border rounded-lg p-4 shadow bg-white text-right">
            <h3 className="text-xl font-semibold text-blue-700">{e.courseName ?? "—"}</h3>
            <p className="text-gray-600 mt-1">الدكتور: {e.teacherName ?? "—"}</p>
            <p className="text-gray-600">
              الوقت: {e.startTime} – {e.endTime}
            </p>
            {e.room && <p className="text-gray-600">القاعة: {e.room}</p>}
          </div>
        ))
      )}
    </div>
  );
}
