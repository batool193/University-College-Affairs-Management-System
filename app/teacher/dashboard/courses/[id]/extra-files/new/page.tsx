"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function NewExtraFilePage() {
  const { id: courseId } = useParams<{ id: string }>();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const title = (form.querySelector('[name="name"]') as HTMLInputElement).value;
    const file = (form.querySelector('input[type="file"]') as HTMLInputElement).files?.[0];

    if (!file) { setError("يجب اختيار ملف"); return; }

    setSubmitting(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", "material");
      const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
      if (!uploadRes.ok) { setError("فشل رفع الملف"); return; }
      const { url } = await uploadRes.json();

      const res = await fetch(`/api/teacher/courses/${courseId}/extra-files`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, fileUrl: url }),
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
        <h1 className="text-2xl font-bold text-blue-900 mb-4">إضافة ملف إضافي</h1>
        <p className="text-gray-600 mb-6">يرجى تعبئة الحقول التالية لإضافة ملف إضافي.</p>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">اسم الملف *</label>
            <input name="name" required className="w-full border rounded px-3 py-2" placeholder="مثال: ملخص الفصل الأول" />
          </div>

          <div>
            <label className="block mb-1 font-medium">الملف *</label>
            <input type="file" accept=".pdf,.doc,.docx,.zip,.txt" className="w-full border rounded px-3 py-2 bg-white" />
          </div>

          <button type="submit" disabled={submitting} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition w-full disabled:opacity-50">
            {submitting ? "جاري الإضافة..." : "إضافة الملف"}
          </button>
        </form>
      </div>
    </div>
  );
}
