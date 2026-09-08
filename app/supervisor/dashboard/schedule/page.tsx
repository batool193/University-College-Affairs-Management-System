"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { Timetable, type TimetableEntry } from "@/components/schedule/timetable";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import { DAY_LABELS_AR } from "@/lib/constants";
import { getAcademicYearLabel, getClassSectionLabel, getSpecializationLabel } from "@/lib/academic";

const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday"] as const;

export default function SupervisorSchedulePage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [mode, setMode] = useState<"week" | "day">("week");
  const [selectedDay, setSelectedDay] = useState("sunday");
  const [sectionFilter, setSectionFilter] = useState("");
  const [sections, setSections] = useState<string[]>([]);
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    const params = new URLSearchParams();
    if (sectionFilter) params.set("section", sectionFilter);
    setLoading(true);
    fetch(`/api/supervisor/schedule?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setEntries(d.entries ?? []);
        setSections(d.sections ?? []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!user) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, sectionFilter]);

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader
        title="الجدول الدراسي"
        description={
          user?.academicYear
            ? `${getAcademicYearLabel(user.academicYear)}${user.specialization ? ` — ${getSpecializationLabel(user.specialization)}` : ""}`
            : "لم يتم تحديد نطاق إشراف لحسابك بعد"
        }
        size="md"
      />

      <div className="flex flex-wrap gap-3">
        <Select value={sectionFilter || "all"} onValueChange={(v) => setSectionFilter(v === "all" ? "" : v)}>
          <SelectTrigger><SelectValue placeholder="الشعبة" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الشعب</SelectItem>
            {sections.map((s) => (
              <SelectItem key={s} value={s}>{getClassSectionLabel(s)}</SelectItem>
            ))}
          </SelectContent>
        </Select>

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
          columns={{ teacher: true, room: true, scope: true }}
          emptyMessage="لا توجد إدخالات في الجدول لنطاق إشرافك حالياً."
        />
      )}
    </div>
  );
}
