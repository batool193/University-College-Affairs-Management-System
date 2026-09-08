"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import {
  getAcademicYearLabel,
  getClassSectionLabel,
  getSemesterLabel,
  getSpecializationLabel,
} from "@/lib/academic";
import { toast } from "@/hooks/use-toast";

type Course = {
  id: string;
  name: string;
  academicYear: string;
  classSection: string | null;
  semester: string;
  specialization: string | null;
};

function describeCourseAudience(c: Course): string {
  const parts = [getAcademicYearLabel(c.academicYear)];
  if (c.specialization) parts.push(getSpecializationLabel(c.specialization));
  if (c.classSection) parts.push(`الشعبة ${getClassSectionLabel(c.classSection)}`);
  parts.push(getSemesterLabel(c.semester));
  return `طلاب مادة "${c.name}" (${parts.join("، ")})`;
}

export default function NewAnnouncementPage() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    fetch("/api/teacher/courses")
      .then((r) => r.json())
      .then((d) => setCourses(d.courses ?? []));
  }, [user]);

  const selectedCourse = useMemo(() => courses.find((c) => c.id === courseId) ?? null, [courses, courseId]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const form = new FormData(e.currentTarget);

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/teacher/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.get("title") as string,
          content: form.get("content") as string,
          targetType: "course",
          targetCourseId: courseId,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "حدث خطأ"); return; }
      toast({ title: "تم نشر الإعلان", description: `تم إشعار ${data.recipientCount} طالب.`, variant: "success" });
      router.push("/teacher/dashboard/announcements");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-blue-900 mb-4">إضافة إعلان جديد</h1>
        <p className="text-gray-600 mb-6">
          يصل الإعلان إلى طلاب إحدى موادك فقط. اختر المادة وسيتم تحديد الجمهور تلقائياً حسب سنتها وشعبتها وتخصصها.
        </p>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}
        {courses.length === 0 && (
          <p className="text-amber-600 text-sm mb-4">لا توجد لديك مواد بعد — أضف مادة أولاً لتتمكن من نشر إعلان.</p>
        )}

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
            <label className="block mb-1 font-medium">المادة *</label>
            <select
              required
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full border rounded px-3 py-2 bg-white"
            >
              <option value="">اختر مادة</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          {selectedCourse && (
            <p className="text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded px-3 py-2">
              سيصل هذا الإعلان إلى {describeCourseAudience(selectedCourse)}.
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !courseId}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition w-full disabled:opacity-50"
          >
            {submitting ? "جاري النشر..." : "نشر الإعلان"}
          </button>
        </form>
      </div>
    </div>
  );
}
