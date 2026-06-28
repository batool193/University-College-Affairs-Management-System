"use client";

import Link from "next/link";
import { CheckCircle } from "lucide-react";

export default function RegisterSuccess() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-blue-100 px-4">
      <div className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-md text-center">
        <div className="flex justify-center mb-4">
          <CheckCircle className="w-16 h-16 text-green-500" />
        </div>

        <h1 className="text-2xl font-bold text-green-700 mb-4">
          تم إنشاء الحساب بنجاح!
        </h1>

        <p className="text-gray-600 mb-6">
          يمكنك الآن تسجيل الدخول والوصول إلى منصة الطالب
        </p>

        <Link
          href="/student/dashboard"
          className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-6 rounded-lg inline-block font-semibold transition"
        >
          البدء من هنا
        </Link>

        <p className="mt-4 text-sm text-gray-500">
          أو{" "}
          <Link href="/auth/student/login" className="text-blue-700 font-semibold">
            تسجيل الدخول
          </Link>
        </p>
      </div>
    </main>
  );
}
