"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SupervisorUploadSchedulePage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleUpload = async () => {
    if (!file) { setError("الرجاء اختيار ملف"); return; }
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) { setError("فشل رفع الملف، يرجى المحاولة مرة أخرى"); return; }
      setSuccess(true);
    } finally {
      setUploading(false);
    }
  };

  if (success) {
    return (
      <div dir="rtl" className="space-y-6">
        <h1 className="text-2xl font-bold text-blue-900">رفع جدول جديد</h1>
        <div className="bg-white border rounded-lg shadow p-6 space-y-4 text-center">
          <p className="text-green-700 font-semibold text-lg">تم رفع الملف بنجاح</p>
          <p className="text-gray-600">سيقوم فريق الإدارة بمراجعة الجدول وتفعيله في النظام.</p>
          <button
            onClick={() => router.push("/supervisor/dashboard/schedule/view")}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition"
          >
            عرض الجدول الحالي
          </button>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">رفع جدول جديد</h1>
      <div className="bg-white border rounded-lg shadow p-6 space-y-4">
        <p className="text-gray-600 text-sm">
          يرجى رفع ملف الجدول الدراسي (Excel أو CSV). سيتم مراجعته وتفعيله من قِبل الإدارة.
        </p>

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="border p-2 rounded w-full"
        />

        <div className="flex gap-3">
          <button
            onClick={handleUpload}
            disabled={uploading}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 transition"
          >
            {uploading ? "جاري الرفع..." : "رفع الملف"}
          </button>
          <button
            onClick={() => router.push("/supervisor/dashboard/schedule")}
            className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 transition"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
