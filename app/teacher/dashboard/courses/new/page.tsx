"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewCoursePage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = {
      name: form.get("name") as string,
      code: form.get("code") as string,
      academicYear: form.get("academicYear") as string,
      classSection: form.get("classSection") as string,
      semester: form.get("semester") as string,
    };

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/teacher/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "حدث خطأ"); return; }
      router.push("/teacher/dashboard/courses");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-blue-900 mb-4">إضافة مادة جديدة</h1>
        <p className="text-gray-600 mb-6">يرجى تعبئة الحقول التالية لإضافة مادة جديدة.</p>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">اسم المادة *</label>
            <input name="name" required className="w-full border rounded px-3 py-2" placeholder="مثال: برمجة 1" />
          </div>

          <div>
            <label className="block mb-1 font-medium">رمز المادة (اختياري)</label>
            <input name="code" className="w-full border rounded px-3 py-2" placeholder="مثال: CS101" />
          </div>

          <div>
            <label className="block mb-1 font-medium">السنة الدراسية *</label>
            <select name="academicYear" required className="w-full border rounded px-3 py-2 bg-white">
              <option value="">اختر السنة</option>
              <option value="السنة الأولى">السنة الأولى</option>
              <option value="السنة الثانية">السنة الثانية</option>
              <option value="السنة الثالثة">السنة الثالثة</option>
              <option value="السنة الرابعة">السنة الرابعة</option>
            </select>
          </div>

          <div>
            <label className="block mb-1 font-medium">الشعبة (اختياري)</label>
            <select name="classSection" className="w-full border rounded px-3 py-2 bg-white">
              <option value="">اختر الشعبة</option>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="C">C</option>
            </select>
          </div>

          <div>
            <label className="block mb-1 font-medium">الفصل الدراسي *</label>
            <select name="semester" required className="w-full border rounded px-3 py-2 bg-white">
              <option value="">اختر الفصل</option>
              <option value="1">الفصل الأول</option>
              <option value="2">الفصل الثاني</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition w-full disabled:opacity-50"
          >
            {submitting ? "جاري الإضافة..." : "إضافة المادة"}
          </button>
        </form>
      </div>
    </div>
  );
}
