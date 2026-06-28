"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type Course = { id: string; name: string };

export default function EditAnnouncementPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetType, setTargetType] = useState("all");
  const [targetYear, setTargetYear] = useState("");
  const [targetSection, setTargetSection] = useState("");
  const [targetCourseId, setTargetCourseId] = useState("");
  const [targetSemester, setTargetSemester] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id || !user) return;
    Promise.all([
      fetch(`/api/teacher/announcements/${id}`).then((r) => r.json()),
      fetch("/api/teacher/courses").then((r) => r.json()),
    ]).then(([annData, coursesData]) => {
      const a = annData.announcement;
      if (a) {
        setTitle(a.title);
        setContent(a.content);
        setTargetType(a.targetType ?? "all");
        setTargetYear(a.targetYear ?? "");
        setTargetSection(a.targetSection ?? "");
        setTargetCourseId(a.targetCourseId ?? "");
        setTargetSemester(a.targetSemester ?? "");
      }
      setCourses(coursesData.courses ?? []);
    }).finally(() => setLoading(false));
  }, [id, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/teacher/announcements/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          targetType,
          targetYear: targetType === "year" ? targetYear : null,
          targetSection: targetType === "section" ? targetSection : null,
          targetCourseId: targetType === "course" ? targetCourseId : null,
          targetSemester: targetType === "semester" ? targetSemester : null,
        }),
      });
      if (!res.ok) { setError("حدث خطأ أثناء التعديل"); return; }
      router.push("/teacher/dashboard/announcements");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-blue-900 mb-4">تعديل الإعلان</h1>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">عنوان الإعلان *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required className="w-full border rounded px-3 py-2" />
          </div>

          <div>
            <label className="block mb-1 font-medium">نص الإعلان *</label>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} required className="w-full border rounded px-3 py-2 h-32 resize-none" />
          </div>

          <div>
            <label className="block mb-1 font-medium">الجمهور المستهدف</label>
            <select value={targetType} onChange={(e) => setTargetType(e.target.value)} className="w-full border rounded px-3 py-2 bg-white">
              <option value="all">الكل</option>
              <option value="course">مادة محددة</option>
              <option value="year">سنة دراسية</option>
              <option value="section">شعبة محددة</option>
              <option value="semester">فصل دراسي</option>
            </select>
          </div>

          {targetType === "course" && (
            <div>
              <label className="block mb-1 font-medium">اختر المادة</label>
              <select value={targetCourseId} onChange={(e) => setTargetCourseId(e.target.value)} required className="w-full border rounded px-3 py-2 bg-white">
                <option value="">اختر مادة</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}

          {targetType === "year" && (
            <div>
              <label className="block mb-1 font-medium">السنة الدراسية</label>
              <select value={targetYear} onChange={(e) => setTargetYear(e.target.value)} required className="w-full border rounded px-3 py-2 bg-white">
                <option value="">اختر السنة</option>
                <option value="السنة الأولى">السنة الأولى</option>
                <option value="السنة الثانية">السنة الثانية</option>
                <option value="السنة الثالثة">السنة الثالثة</option>
                <option value="السنة الرابعة">السنة الرابعة</option>
              </select>
            </div>
          )}

          {targetType === "section" && (
            <div>
              <label className="block mb-1 font-medium">الشعبة</label>
              <input value={targetSection} onChange={(e) => setTargetSection(e.target.value)} required className="w-full border rounded px-3 py-2" />
            </div>
          )}

          {targetType === "semester" && (
            <div>
              <label className="block mb-1 font-medium">الفصل الدراسي</label>
              <select value={targetSemester} onChange={(e) => setTargetSemester(e.target.value)} required className="w-full border rounded px-3 py-2 bg-white">
                <option value="">اختر الفصل</option>
                <option value="1">الفصل الأول</option>
                <option value="2">الفصل الثاني</option>
              </select>
            </div>
          )}

          <div className="flex justify-between pt-2">
            <button type="submit" disabled={submitting} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition disabled:opacity-50">
              {submitting ? "جاري الحفظ..." : "حفظ التعديلات"}
            </button>
            <button type="button" onClick={() => router.push("/teacher/dashboard/announcements")} className="bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400 transition">
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
