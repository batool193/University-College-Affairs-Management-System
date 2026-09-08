"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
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

export default function EditAssistantAnnouncementPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [courseId, setCourseId] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id || !user) return;
    Promise.all([
      fetch(`/api/assistant/announcements/${id}`).then((r) => r.json()),
      fetch("/api/assistant/courses").then((r) => r.json()),
    ]).then(([annData, coursesData]) => {
      const a = annData.announcement;
      if (a) {
        setTitle(a.title);
        setContent(a.content);
        setCourseId(a.targetCourseId ?? "");
      }
      setCourses(coursesData.courses ?? []);
    }).finally(() => setLoading(false));
  }, [id, user]);

  const selectedCourse = useMemo(() => courses.find((c) => c.id === courseId) ?? null, [courses, courseId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/assistant/announcements/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          targetType: "course",
          targetCourseId: courseId,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "حدث خطأ أثناء التعديل"); return; }
      toast({
        title: "تم حفظ التعديلات",
        description: data.newlyNotified > 0 ? `تم إشعار ${data.newlyNotified} طالب جديد.` : "لا يوجد طلاب جدد لإشعارهم.",
        variant: "success",
      });
      router.push("/assistant/dashboard/announcements");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-teal-900 mb-4">تعديل الإعلان</h1>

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
            <label className="block mb-1 font-medium">المادة *</label>
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)} required className="w-full border rounded px-3 py-2 bg-white">
              <option value="">اختر مادة</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          {selectedCourse && (
            <p className="text-sm text-teal-800 bg-teal-50 border border-teal-200 rounded px-3 py-2">
              سيصل هذا الإعلان إلى {describeCourseAudience(selectedCourse)}.
            </p>
          )}

          <div className="flex justify-between pt-2">
            <button type="submit" disabled={submitting} className="bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700 transition disabled:opacity-50">
              {submitting ? "جاري الحفظ..." : "حفظ التعديلات"}
            </button>
            <button type="button" onClick={() => router.push("/assistant/dashboard/announcements")} className="bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400 transition">
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
