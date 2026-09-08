"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { getArabicDayLabel } from "@/lib/constants";
import {
  ACADEMIC_YEARS,
  SEMESTERS,
  CLASS_SECTIONS,
  getAcademicYearLabel,
  getSemesterLabel,
  getClassSectionLabel,
} from "@/lib/academic";

type CourseOption = { id: string; name: string; code: string | null; teacherId: string };

type ProposedEntry = {
  courseId: string;
  courseName: string;
  teacherId: string;
  teacherName: string;
  assistantId: string | null;
  assistantName: string | null;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room: string | null;
};

type Unscheduled = { courseId: string; courseName: string; reason: string };

export default function ScheduleGeneratorPage() {
  const [years, setYears] = useState<string[]>([]);
  const [semesters, setSemesters] = useState<string[]>([]);
  const [sections, setSections] = useState<string[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [academicYear, setAcademicYear] = useState("");
  const [semester, setSemester] = useState("");
  const [classSection, setClassSection] = useState("");

  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [coursesError, setCoursesError] = useState("");

  const [entries, setEntries] = useState<ProposedEntry[]>([]);
  const [unscheduled, setUnscheduled] = useState<Unscheduled[]>([]);
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [generateError, setGenerateError] = useState("");

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    setYears([...ACADEMIC_YEARS]);
    setSemesters([...SEMESTERS]);
    setSections([...CLASS_SECTIONS]);
    setAcademicYear(ACADEMIC_YEARS[0]);
    setSemester(SEMESTERS[0]);
    setClassSection(CLASS_SECTIONS[0]);
    setLoadingOptions(false);
  }, []);

  const loadCourses = async () => {
    setCoursesError("");
    setCourses([]);
    setSelectedCourseIds([]);
    setGenerated(false);
    setEntries([]);
    setUnscheduled([]);
    setSaved(false);
    setLoadingCourses(true);
    try {
      const res = await fetch(
        `/api/admin/schedule-generator?academicYear=${academicYear}&semester=${semester}&classSection=${classSection}`
      );
      const data = await res.json();
      if (!res.ok) { setCoursesError(data.error ?? "حدث خطأ"); return; }
      setCourses(data.courses ?? []);
      setSelectedCourseIds((data.courses ?? []).map((c: CourseOption) => c.id));
      if ((data.courses ?? []).length === 0) setCoursesError("لا توجد مواد نشطة لهذا القسم.");
    } finally {
      setLoadingCourses(false);
    }
  };

  const toggleCourse = (id: string) => {
    setSelectedCourseIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleGenerate = async () => {
    if (selectedCourseIds.length === 0) { setGenerateError("اختر مادة واحدة على الأقل"); return; }
    setGenerateError("");
    setGenerated(false);
    setSaved(false);
    setSaveError("");
    setGenerating(true);
    try {
      const res = await fetch("/api/admin/schedule-generator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ academicYear, semester, classSection, courseIds: selectedCourseIds }),
      });
      const data = await res.json();
      if (!res.ok) { setGenerateError(data.error ?? "حدث خطأ"); return; }
      setEntries(data.entries ?? []);
      setUnscheduled(data.unscheduled ?? []);
      setGenerated(true);
    } finally {
      setGenerating(false);
    }
  };

  const setEntryRoom = (index: number, room: string) => {
    setEntries((prev) => prev.map((e, i) => (i === index ? { ...e, room: room || null } : e)));
  };

  const handleSave = async () => {
    setSaveError("");
    setSaving(true);
    try {
      const res = await fetch("/api/admin/schedule-generator?save=true", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          academicYear, semester, classSection,
          entries: entries.map((e) => ({
            courseId: e.courseId, dayOfWeek: e.dayOfWeek, startTime: e.startTime, endTime: e.endTime,
            teacherId: e.teacherId, assistantId: e.assistantId, room: e.room,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) { setSaveError(data.error ?? "حدث خطأ أثناء الحفظ"); return; }
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-8">
      <PageHeader
        title="توليد البرنامج الدراسي"
        description="يتم توليد البرنامج تلقائياً بناءً على أوقات توفر الدكاترة والمعيدين. حفظ برنامج جديد لقسم يستبدل بالكامل أي برنامج سابق لنفس السنة والفصل والشعبة."
        size="md"
      />

      {/* Step 1: Select section */}
      <Card className="shadow-sm">
        <CardHeader><CardTitle>الخطوة 1: اختر السنة والفصل والشعبة</CardTitle></CardHeader>
        <CardContent>
          {loadingOptions ? (
            <p className="text-gray-500 text-sm">جاري تحميل الخيارات...</p>
          ) : years.length === 0 ? (
            <p className="text-amber-600 text-sm">لا توجد مواد نشطة في قاعدة البيانات. أضف مواد أولاً من لوحة الدكتور.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-6 items-end">
                <div className="flex flex-col gap-1">
                  <label className="text-sm font-medium">السنة الدراسية</label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="border rounded px-3 py-2 bg-white text-sm min-w-[140px]"
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>{getAcademicYearLabel(y)}</option>
                  ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-sm font-medium">الفصل الدراسي</label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="border rounded px-3 py-2 bg-white text-sm min-w-[140px]"
                  >
                    {semesters.map((s) => (
                      <option key={s} value={s}>{getSemesterLabel(s)}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-sm font-medium">الشعبة</label>
                  <select
                    value={classSection}
                    onChange={(e) => setClassSection(e.target.value)}
                    className="border rounded px-3 py-2 bg-white text-sm min-w-[120px]"
                  >
                    {sections.map((s) => (
                      <option key={s} value={s}>{getClassSectionLabel(s)}</option>
                  ))}
                  </select>
                </div>

                <Button
                  onClick={loadCourses}
                  disabled={loadingCourses || !academicYear || !semester || !classSection}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {loadingCourses ? "جاري التحميل..." : "تحميل المواد"}
                </Button>
              </div>

              {coursesError && <p className="text-amber-600 text-sm mt-3">{coursesError}</p>}
            </>
          )}
        </CardContent>
      </Card>

      {/* Step 2: Select courses */}
      {courses.length > 0 && (
        <Card className="shadow-sm">
          <CardHeader><CardTitle>الخطوة 2: اختر المواد المراد جدولتها</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex gap-3 mb-4">
                <button
                  onClick={() => setSelectedCourseIds(courses.map((c) => c.id))}
                  className="text-sm text-blue-600 hover:underline"
                >
                  تحديد الكل
                </button>
                <span className="text-gray-400">|</span>
                <button
                  onClick={() => setSelectedCourseIds([])}
                  className="text-sm text-gray-500 hover:underline"
                >
                  إلغاء التحديد
                </button>
              </div>

              {courses.map((c) => (
                <label key={c.id} className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 p-2 rounded">
                  <input
                    type="checkbox"
                    checked={selectedCourseIds.includes(c.id)}
                    onChange={() => toggleCourse(c.id)}
                    className="w-4 h-4"
                  />
                  <span className="text-sm font-medium">{c.name}</span>
                  {c.code && <span className="text-gray-500 text-xs">({c.code})</span>}
                </label>
              ))}
            </div>

            {generateError && <p className="text-red-600 text-sm mt-3">{generateError}</p>}

            <div className="mt-5">
              <Button
                onClick={handleGenerate}
                disabled={generating || selectedCourseIds.length === 0}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                {generating ? "جاري التوليد..." : "توليد البرنامج"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Results */}
      {generated && (
        <Card className="shadow-sm">
          <CardHeader><CardTitle>الخطوة 3: مراجعة البرنامج المقترح</CardTitle></CardHeader>
          <CardContent className="space-y-6">

            {entries.length === 0 && unscheduled.length === 0 && (
              <p className="text-gray-500 text-sm">لا توجد نتائج. تأكد من إضافة أوقات التوفر للدكاترة.</p>
            )}

            {(entries.length > 0 || unscheduled.length > 0) && (
              <div
                className={`rounded-lg border p-3 text-sm ${
                  unscheduled.length === 0
                    ? "bg-green-50 border-green-200 text-green-800"
                    : "bg-amber-50 border-amber-200 text-amber-800"
                }`}
              >
                {unscheduled.length === 0
                  ? `تم جدولة جميع المواد (${entries.length}) دون أي تعارض.`
                  : `تم جدولة ${entries.length} من ${entries.length + unscheduled.length} مادة — ${unscheduled.length} مادة بحاجة لمراجعة (انظر أدناه).`}
              </div>
            )}

            {entries.length > 0 && (
              <div>
                <h3 className="font-semibold text-green-700 mb-3">
                  المواد المجدولة ({entries.length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b">
                        <th className="text-right p-3 font-medium">المادة</th>
                        <th className="text-right p-3 font-medium">الدكتور</th>
                        <th className="text-right p-3 font-medium">اليوم</th>
                        <th className="text-right p-3 font-medium">الوقت</th>
                        <th className="text-right p-3 font-medium">المعيد</th>
                        <th className="text-right p-3 font-medium">القاعة (اختياري)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((e, i) => (
                        <tr key={i} className="border-b hover:bg-gray-50">
                          <td className="p-3">{e.courseName}</td>
                          <td className="p-3 text-blue-700">{e.teacherName}</td>
                          <td className="p-3">{getArabicDayLabel(e.dayOfWeek)}</td>
                          <td className="p-3 font-mono">{e.startTime} – {e.endTime}</td>
                          <td className="p-3">
                            {e.assistantName
                              ? <span className="text-teal-700 font-medium">{e.assistantName}</span>
                              : <span className="text-gray-400 text-xs">لا يوجد</span>}
                          </td>
                          <td className="p-3">
                            <input
                              type="text"
                              value={e.room ?? ""}
                              onChange={(ev) => setEntryRoom(i, ev.target.value)}
                              disabled={saved}
                              placeholder="مثال: قاعة 101"
                              className="border rounded px-2 py-1 text-sm w-28 disabled:bg-gray-100"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {unscheduled.length > 0 && (
              <div>
                <h3 className="font-semibold text-amber-700 mb-3">
                  مواد لم يتم جدولتها ({unscheduled.length})
                </h3>
                <div className="space-y-2">
                  {unscheduled.map((u) => (
                    <div key={u.courseId} className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                      <span className="font-medium text-sm">{u.courseName}</span>
                      <span className="text-amber-700 text-xs">— {u.reason}</span>
                    </div>
                  ))}
                </div>
                <p className="text-gray-500 text-xs mt-2">
                  لجدولة هذه المواد، أضف أوقات توفر للدكاترة المعنيين أولاً.
                </p>
              </div>
            )}

            {entries.length > 0 && !saved && (
              <div className="pt-2">
                {saveError && <p className="text-red-600 text-sm mb-3">{saveError}</p>}
                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {saving ? "جاري النشر..." : "نشر البرنامج"}
                </Button>
                <p className="text-gray-500 text-xs mt-2">
                  سيستبدل هذا أي برنامج سابق لنفس السنة والفصل والشعبة بالكامل، وسيتم إشعار الطلاب والكادر المتأثر تلقائياً إن كان هناك تغيير فعلي.
                </p>
              </div>
            )}

            {saved && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-green-700 font-medium">تم نشر البرنامج بنجاح!</p>
                <p className="text-green-600 text-sm mt-1">يمكن للطلاب والدكاترة الاطلاع على البرنامج الآن.</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
