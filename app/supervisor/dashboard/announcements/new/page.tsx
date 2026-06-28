"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function AddAnnouncementPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetType, setTargetType] = useState("all");
  const [targetYear, setTargetYear] = useState("");
  const [targetSection, setTargetSection] = useState("");
  const [targetSemester, setTargetSemester] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/supervisor/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          targetType,
          targetYear: targetType === "year" ? targetYear : null,
          targetSection: targetType === "section" ? targetSection : null,
          targetSemester: targetType === "semester" ? targetSemester : null,
          targetCourseId: null,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "حدث خطأ"); return; }
      router.push("/supervisor/dashboard/announcements");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white border rounded-lg shadow p-6 space-y-5 max-w-2xl mx-auto"
      >
        <h1 className="text-2xl font-bold text-blue-900">إضافة إعلان جديد</h1>

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">عنوان الإعلان</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="اكتب عنوان الإعلان هنا..."
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">نص الإعلان</label>
          <textarea
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm h-40 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="اكتب نص الإعلان هنا..."
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">الجمهور المستهدف</label>
          <select
            value={targetType}
            onChange={(e) => setTargetType(e.target.value)}
            className="w-full border rounded px-3 py-2 bg-white text-sm"
          >
            <option value="all">الكل</option>
            <option value="year">سنة دراسية</option>
            <option value="section">شعبة محددة</option>
            <option value="semester">فصل دراسي</option>
          </select>
        </div>

        {targetType === "year" && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">السنة الدراسية</label>
            <select
              value={targetYear}
              onChange={(e) => setTargetYear(e.target.value)}
              required
              className="w-full border rounded px-3 py-2 bg-white text-sm"
            >
              <option value="">اختر السنة</option>
              <option value="السنة الأولى">السنة الأولى</option>
              <option value="السنة الثانية">السنة الثانية</option>
              <option value="السنة الثالثة">السنة الثالثة</option>
              <option value="السنة الرابعة">السنة الرابعة</option>
            </select>
          </div>
        )}

        {targetType === "section" && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">الشعبة</label>
            <input
              value={targetSection}
              onChange={(e) => setTargetSection(e.target.value)}
              required
              className="w-full border rounded px-3 py-2 text-sm"
              placeholder="مثال: A"
            />
          </div>
        )}

        {targetType === "semester" && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">الفصل الدراسي</label>
            <select
              value={targetSemester}
              onChange={(e) => setTargetSemester(e.target.value)}
              required
              className="w-full border rounded px-3 py-2 bg-white text-sm"
            >
              <option value="">اختر الفصل</option>
              <option value="1">الفصل الأول</option>
              <option value="2">الفصل الثاني</option>
            </select>
          </div>
        )}

        <div className="flex items-center justify-between pt-3">
          <Link
            href="/supervisor/dashboard/announcements"
            className="text-gray-600 bg-gray-100 px-4 py-2 rounded hover:bg-gray-200 transition text-sm"
          >
            إلغاء
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition text-sm disabled:opacity-50"
          >
            {submitting ? "جاري النشر..." : "نشر الإعلان"}
          </button>
        </div>
      </form>
    </div>
  );
}
