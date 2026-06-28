"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function NewReferencePage() {
  const { id: courseId } = useParams<{ id: string }>();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const title = form.get("title") as string;
    const url = form.get("url") as string;

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/teacher/courses/${courseId}/references`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, url }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "حدث خطأ"); return; }
      router.push(`/teacher/dashboard/courses/${courseId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-blue-900 mb-4">إضافة مرجع خارجي</h1>
        <p className="text-gray-600 mb-6">يرجى تعبئة الحقول التالية لإضافة مرجع خارجي.</p>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">عنوان المرجع *</label>
            <input name="title" required className="w-full border rounded px-3 py-2" placeholder="مثال: C++ Tutorial" />
          </div>

          <div>
            <label className="block mb-1 font-medium">الرابط الخارجي *</label>
            <input
              name="url"
              required
              type="url"
              className="w-full border rounded px-3 py-2"
              placeholder="https://example.com"
            />
          </div>

          <button type="submit" disabled={submitting} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition w-full disabled:opacity-50">
            {submitting ? "جاري الإضافة..." : "إضافة المرجع"}
          </button>
        </form>
      </div>
    </div>
  );
}
