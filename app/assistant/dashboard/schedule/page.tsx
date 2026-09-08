"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { Timetable, type TimetableEntry } from "@/components/schedule/timetable";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import { DAY_LABELS_AR } from "@/lib/constants";

const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday"] as const;

export default function AssistantSchedulePage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [mode, setMode] = useState<"week" | "day">("week");
  const [selectedDay, setSelectedDay] = useState("sunday");
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/assistant/schedule")
      .then((r) => r.json())
      .then((d) => setEntries(d.entries ?? []))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader title="جدولي الدراسي" description="جدول مهامك كمعيد للفصل الدراسي الحالي" size="md" color="teal" />

      <div className="flex flex-wrap gap-3">
        <Select value={mode} onValueChange={(v) => setMode(v as "week" | "day")}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="week">الجدول الأسبوعي</SelectItem>
            <SelectItem value="day">الجدول اليومي</SelectItem>
          </SelectContent>
        </Select>

        {mode === "day" && (
          <Select value={selectedDay} onValueChange={setSelectedDay}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {DAY_KEYS.map((dk) => (
                <SelectItem key={dk} value={dk}>{DAY_LABELS_AR[dk]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <Timetable
          entries={entries}
          view={mode}
          selectedDay={selectedDay}
          columns={{ room: true, scope: true }}
          emptyMessage="لا يوجد جدول دراسي مسجل لك حالياً. يتم تعيين الجدول من قِبل الإدارة."
        />
      )}
    </div>
  );
}
