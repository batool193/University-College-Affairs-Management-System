"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function NewLecturePage() {
  const { id: courseId } = useParams<{ id: string }>();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const title = form.get("title") as string;
    const description = form.get("description") as string;
    const file = (e.currentTarget.querySelector('input[type="file"]') as HTMLInputElement).files?.[0];

    setSubmitting(true);
    setError("");
    try {
      let fileUrl: string | null = null;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("category", "lecture");
        const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
        if (!uploadRes.ok) { setError("فشل رفع الملف"); return; }
        const uploadData = await uploadRes.json();
        fileUrl = uploadData.url;
      }

      const res = await fetch(`/api/teacher/courses/${courseId}/lectures`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, fileUrl }),
      });
      if (!res.ok) { setError("حدث خطأ أثناء الحفظ"); return; }
      router.push(`/teacher/dashboard/courses/${courseId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-blue-900 mb-4">إضافة محاضرة جديدة</h1>
        <p className="text-gray-600 mb-6">يرجى تعبئة الحقول التالية لإضافة محاضرة جديدة.</p>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">عنوان المحاضرة *</label>
            <input name="title" required className="w-full border rounded px-3 py-2" placeholder="مثال: المحاضرة الأولى: مقدمة" />
          </div>

          <div>
            <label className="block mb-1 font-medium">وصف المحاضرة (اختياري)</label>
            <textarea name="description" className="w-full border rounded px-3 py-2 h-24 resize-none" placeholder="اكتب وصفاً بسيطاً..." />
          </div>

          <div>
            <label className="block mb-1 font-medium">ملف المحاضرة (اختياري)</label>
            <input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.zip,.txt" className="w-full border rounded px-3 py-2 bg-white" />
          </div>

          <button type="submit" disabled={submitting} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition w-full disabled:opacity-50">
            {submitting ? "جاري الإضافة..." : "إضافة المحاضرة"}
          </button>
        </form>
      </div>
    </div>
  );
}
