"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type Course = { id: string; name: string };

export default function NewAnnouncementPage() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [courses, setCourses] = useState<Course[]>([]);
  const [targetType, setTargetType] = useState("all");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    fetch("/api/teacher/courses")
      .then((r) => r.json())
      .then((d) => setCourses(d.courses ?? []));
  }, [user]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);

    const body: Record<string, string | null> = {
      title: form.get("title") as string,
      content: form.get("content") as string,
      targetType,
      targetYear: targetType === "year" ? (form.get("targetYear") as string) : null,
      targetSection: targetType === "section" ? (form.get("targetSection") as string) : null,
      targetCourseId: targetType === "course" ? (form.get("targetCourseId") as string) : null,
      targetSemester: targetType === "semester" ? (form.get("targetSemester") as string) : null,
    };

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/teacher/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "حدث خطأ"); return; }
      router.push("/teacher/dashboard/announcements");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-blue-900 mb-4">إضافة إعلان جديد</h1>
        <p className="text-gray-600 mb-6">يرجى تعبئة الحقول التالية لنشر إعلان جديد.</p>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">عنوان الإعلان *</label>
            <input name="title" required className="w-full border rounded px-3 py-2" placeholder="عنوان الإعلان..." />
          </div>

          <div>
            <label className="block mb-1 font-medium">نص الإعلان *</label>
            <textarea name="content" required className="w-full border rounded px-3 py-2 h-32 resize-none" placeholder="اكتب تفاصيل الإعلان هنا..." />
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
              <select name="targetCourseId" required className="w-full border rounded px-3 py-2 bg-white">
                <option value="">اختر مادة</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          {targetType === "year" && (
            <div>
              <label className="block mb-1 font-medium">السنة الدراسية</label>
              <select name="targetYear" required className="w-full border rounded px-3 py-2 bg-white">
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
              <input name="targetSection" required className="w-full border rounded px-3 py-2" placeholder="مثال: A" />
            </div>
          )}

          {targetType === "semester" && (
            <div>
              <label className="block mb-1 font-medium">الفصل الدراسي</label>
              <select name="targetSemester" required className="w-full border rounded px-3 py-2 bg-white">
                <option value="">اختر الفصل</option>
                <option value="1">الفصل الأول</option>
                <option value="2">الفصل الثاني</option>
              </select>
            </div>
          )}

          <button type="submit" disabled={submitting} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition w-full disabled:opacity-50">
            {submitting ? "جاري النشر..." : "نشر الإعلان"}
          </button>
        </form>
      </div>
    </div>
  );
}
