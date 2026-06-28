"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function EditAssignmentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    fetch(`/api/assistant/assignments/${id}`)
      .then((r) => r.json())
      .then((d) => {
        const a = d.assignment;
        setTitle(a.title ?? "");
        setDescription(a.description ?? "");
        setDueDate(a.dueDate ? a.dueDate.slice(0, 10) : "");
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/assistant/assignments/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, dueDate: dueDate || null }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "حدث خطأ"); return; }
      router.push(`/assistant/dashboard/assignments/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-teal-900 mb-4">تعديل الوظيفة</h1>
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
            <label className="block mb-1 font-medium">تاريخ التسليم</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full border rounded px-3 py-2" />
          </div>
          <button type="submit" disabled={submitting} className="bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700 transition w-full disabled:opacity-50">
            {submitting ? "جاري الحفظ..." : "حفظ التعديلات"}
          </button>
        </form>
      </div>
    </div>
  );
}
