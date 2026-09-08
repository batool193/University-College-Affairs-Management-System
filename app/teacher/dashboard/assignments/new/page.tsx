"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type Course = { id: string; name: string };

export default function NewAssignmentPage() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [courses, setCourses] = useState<Course[]>([]);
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
    const form = e.currentTarget;
    const title = (form.querySelector('[name="title"]') as HTMLInputElement).value;
    const description = (form.querySelector('[name="description"]') as HTMLTextAreaElement).value;
    const courseId = (form.querySelector('[name="courseId"]') as HTMLSelectElement).value;
    const dueDate = (form.querySelector('[name="dueDate"]') as HTMLInputElement).value;
    const file = (form.querySelector('input[type="file"]') as HTMLInputElement).files?.[0];

    setSubmitting(true);
    setError("");
    try {
      let fileUrl: string | null = null;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("category", "assignment_prompt");
        const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
        if (!uploadRes.ok) { setError("فشل رفع الملف"); return; }
        const uploadData = await uploadRes.json();
        fileUrl = uploadData.url;
      }

      const res = await fetch("/api/teacher/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, courseId, dueDate: dueDate || null, fileUrl }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "حدث خطأ"); return; }
      router.push("/teacher/dashboard/assignments");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-blue-900 mb-4">إضافة وظيفة جديدة</h1>
        <p className="text-gray-600 mb-6">يرجى تعبئة الحقول التالية لنشر وظيفة جديدة.</p>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">عنوان الوظيفة *</label>
            <input name="title" required className="w-full border rounded px-3 py-2" placeholder="مثال: واجب حول الحلقة التكرارية" />
          </div>

          <div>
            <label className="block mb-1 font-medium">وصف الوظيفة</label>
            <textarea name="description" className="w-full border rounded px-3 py-2 h-28 resize-none" placeholder="اكتب تفاصيل الوظيفة..." />
          </div>

          <div>
            <label className="block mb-1 font-medium">المادة *</label>
            <select name="courseId" required className="w-full border rounded px-3 py-2 bg-white">
              <option value="">اختر المادة</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block mb-1 font-medium">تاريخ التسليم</label>
            <input type="date" name="dueDate" className="w-full border rounded px-3 py-2" />
          </div>

          <div>
            <label className="block mb-1 font-medium">ملف مرفق (اختياري)</label>
            <input type="file" accept=".pdf,.doc,.docx,.zip,.txt" className="w-full border rounded px-3 py-2" />
          </div>

          <button type="submit" disabled={submitting} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition w-full disabled:opacity-50">
            {submitting ? "جاري النشر..." : "نشر الوظيفة"}
          </button>
        </form>
      </div>
    </div>
  );
}
