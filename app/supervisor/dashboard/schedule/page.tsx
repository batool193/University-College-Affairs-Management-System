"use client";

import Link from "next/link";

export default function SupervisorSchedulePage() {
  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">الجدول</h1>
      <p className="text-gray-600 text-sm">عرض الجدول الدراسي للقسم.</p>

      <div className="flex gap-4">
        <Link
          href="/supervisor/dashboard/schedule/view"
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
        >
          عرض الجدول
        </Link>
        <Link
          href="/supervisor/dashboard/schedule/upload"
          className="px-4 py-2 bg-gray-100 text-gray-800 border rounded hover:bg-gray-200 transition"
        >
          رفع جدول جديد
        </Link>
      </div>
    </div>
  );
}
