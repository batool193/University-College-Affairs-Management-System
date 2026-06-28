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
      const res = await fetch(`/api/assistant/courses/${courseId}/references`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, url }),
      });
      if (!res.ok) { setError("حدث خطأ أثناء الحفظ"); return; }
      router.push(`/assistant/dashboard/courses/${courseId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-teal-900 mb-4">إضافة مرجع خارجي</h1>
        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">عنوان المرجع *</label>
            <input name="title" required className="w-full border rounded px-3 py-2" placeholder="مثال: وثائق Python الرسمية" />
          </div>
          <div>
            <label className="block mb-1 font-medium">الرابط *</label>
            <input name="url" type="url" required className="w-full border rounded px-3 py-2" placeholder="https://..." />
          </div>
          <button type="submit" disabled={submitting} className="bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700 transition w-full disabled:opacity-50">
            {submitting ? "جاري الإضافة..." : "إضافة المرجع"}
          </button>
        </form>
      </div>
    </div>
  );
}
