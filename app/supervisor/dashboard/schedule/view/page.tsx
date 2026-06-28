"use client";

import { useEffect, useState } from "react";
import WeeklySchedule from "@/components/WeeklySchedule";
import DailySchedule from "@/components/DailySchedule";
import { DAY_LABELS_AR, getArabicDayLabel } from "@/lib/constants";

type ScheduleItem = {
  id: string;
  day: string;
  course: string;
  teacher: string;
  time: string;
  room: string;
  academicYear: string;
  classSection: string;
  semester: string;
};

export default function ViewSchedulePage() {
  const [view, setView] = useState("weekly");
  const [selectedDay, setSelectedDay] = useState("sunday");
  const [schedule, setSchedule] = useState<ScheduleItem[] | undefined>(undefined);
  const DEFAULT_YEARS = ["السنة الأولى", "السنة الثانية", "السنة الثالثة", "السنة الرابعة"];
  const DEFAULT_SECTIONS = ["A", "B", "C"];

  const [years, setYears] = useState<string[]>(DEFAULT_YEARS);
  const [sections, setSections] = useState<string[]>(DEFAULT_SECTIONS);
  const [yearFilter, setYearFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (yearFilter) params.set("year", yearFilter);
    if (sectionFilter) params.set("section", sectionFilter);
    fetch(`/api/supervisor/schedule?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setSchedule(d.schedule ?? []);
        const dbYears: string[] = d.years ?? [];
        const dbSections: string[] = d.sections ?? [];
        setYears([...new Set([...DEFAULT_YEARS, ...dbYears])].sort());
        setSections([...new Set([...DEFAULT_SECTIONS, ...dbSections])].sort());
      });
  }, [yearFilter, sectionFilter]);

  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSchedule(undefined);
    setYearFilter(e.target.value);
  };

  const handleSectionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSchedule(undefined);
    setSectionFilter(e.target.value);
  };

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">عرض الجدول</h1>

      <div className="flex flex-wrap gap-4 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-gray-700">السنة الدراسية</label>
          <select
            value={yearFilter}
            onChange={handleYearChange}
            className="border rounded px-3 py-2 bg-white text-sm min-w-[140px]"
          >
            <option value="">الكل</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-gray-700">الشعبة</label>
          <select
            value={sectionFilter}
            onChange={handleSectionChange}
            className="border rounded px-3 py-2 bg-white text-sm min-w-[100px]"
          >
            <option value="">الكل</option>
            {sections.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setView("weekly")}
            className={`px-4 py-2 rounded text-sm ${view === "weekly" ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-800"}`}
          >
            عرض أسبوعي
          </button>
          <button
            onClick={() => setView("daily")}
            className={`px-4 py-2 rounded text-sm ${view === "daily" ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-800"}`}
          >
            عرض يومي
          </button>
        </div>
      </div>

      {view === "daily" && (
        <select
          value={selectedDay}
          onChange={(e) => setSelectedDay(e.target.value)}
          className="border p-2 rounded text-sm"
        >
          {(["sunday", "monday", "tuesday", "wednesday", "thursday"] as const).map((dk) => (
            <option key={dk} value={dk}>{DAY_LABELS_AR[dk]}</option>
          ))}
        </select>
      )}

      {schedule === undefined ? (
        <p className="text-gray-500 text-sm">جاري التحميل...</p>
      ) : schedule.length === 0 ? (
        <p className="text-gray-500 text-sm">لا توجد إدخالات في الجدول.</p>
      ) : view === "weekly" ? (
        <WeeklySchedule schedule={schedule} />
      ) : (
        <DailySchedule schedule={schedule} day={getArabicDayLabel(selectedDay)} />
      )}
    </div>
  );
}
