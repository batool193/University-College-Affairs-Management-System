"use client";

import Link from "next/link";
import { Calendar } from "lucide-react";

export default function TeacherScheduleUploadPage() {
  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white space-y-4 text-center">
        <Calendar size={48} className="mx-auto text-blue-400" />
        <h1 className="text-2xl font-bold text-blue-900">الجدول الدراسي</h1>
        <p className="text-gray-600 leading-relaxed">
          يتم تحديد الجدول الدراسي من قِبل الإدارة الأكاديمية. إذا كانت لديك ملاحظات على جدولك الحالي، يرجى التواصل مع القسم المختص.
        </p>
        <Link
          href="/teacher/dashboard/schedule"
          className="inline-block bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition"
        >
          العودة إلى الجدول
        </Link>
      </div>
    </div>
  );
}
