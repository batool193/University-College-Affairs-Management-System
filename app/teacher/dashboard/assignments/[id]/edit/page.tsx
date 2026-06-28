"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type Course = { id: string; name: string };

export default function EditAssignmentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [courseId, setCourseId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id || !user) return;
    Promise.all([
      fetch(`/api/teacher/assignments/${id}`).then((r) => r.json()),
      fetch("/api/teacher/courses").then((r) => r.json()),
    ]).then(([assignData, coursesData]) => {
      const a = assignData.assignment;
      if (a) {
        setTitle(a.title);
        setDescription(a.description ?? "");
        setCourseId(a.courseId ?? "");
        setDueDate(a.dueDate ? new Date(a.dueDate).toISOString().split("T")[0] : "");
      }
      setCourses(coursesData.courses ?? []);
    }).finally(() => setLoading(false));
  }, [id, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/teacher/assignments/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, courseId, dueDate: dueDate || null }),
      });
      if (!res.ok) { setError("حدث خطأ أثناء التعديل"); return; }
      router.push("/teacher/dashboard/assignments");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-blue-900 mb-4">تعديل الوظيفة</h1>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">عنوان الوظيفة *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required className="w-full border rounded px-3 py-2" />
          </div>

          <div>
            <label className="block mb-1 font-medium">وصف الوظيفة</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="w-full border rounded px-3 py-2 h-28 resize-none" />
          </div>

          <div>
            <label className="block mb-1 font-medium">المادة *</label>
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)} required className="w-full border rounded px-3 py-2 bg-white">
              <option value="">اختر المادة</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block mb-1 font-medium">تاريخ التسليم</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full border rounded px-3 py-2" />
          </div>

          <div className="flex justify-between pt-2">
            <button type="submit" disabled={submitting} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition disabled:opacity-50">
              {submitting ? "جاري الحفظ..." : "تعديل الوظيفة"}
            </button>
            <button type="button" onClick={() => router.push("/teacher/dashboard/assignments")} className="bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400 transition">
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
