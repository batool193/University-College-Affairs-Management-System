"use client";

import Link from "next/link";
import { CheckCircle } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";

export default function RegisterSuccess() {
  return (
    <AuthCard>
      <div className="flex justify-center mb-4 -mt-2">
        <CheckCircle className="w-16 h-16 text-green-500" />
      </div>

      <h2 className="text-2xl font-bold text-green-700 mb-4">تم إنشاء الحساب بنجاح!</h2>

      <p className="text-gray-600 mb-6">يمكنك الآن تسجيل الدخول والوصول إلى منصة الطالب</p>

      <Link
        href="/student/dashboard"
        className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-6 rounded-lg inline-block font-semibold transition"
      >
        البدء من هنا
      </Link>

      <p className="mt-4 text-sm text-gray-500">
        أو{" "}
        <Link href="/auth/student/login" className="text-blue-700 font-semibold hover:underline">
          تسجيل الدخول
        </Link>
      </p>
    </AuthCard>
  );
}
