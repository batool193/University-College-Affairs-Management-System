"use client";

import { useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "@/components/auth/auth-card";

export default function StudentForgetPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: "/auth/student/reset-password",
      });
    } catch {
      // Intentionally ignored — the response is always neutral below,
      // regardless of whether the email exists or sending succeeded.
    }

    setLoading(false);
    setSubmitted(true);
  }

  return (
    <AuthCard title="استعادة كلمة المرور">
      {submitted ? (
        <p className="text-gray-700 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
          إذا كان هذا البريد الإلكتروني مسجلاً لدينا، فسيصلك رابط لإعادة تعيين كلمة المرور خلال دقائق.
        </p>
      ) : (
        <>
          <p className="text-gray-600 mb-4">أدخل بريدك الإلكتروني لإرسال رابط إعادة تعيين كلمة المرور</p>

          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <input
              type="email"
              placeholder="البريد الإلكتروني"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              dir="rtl"
              className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
            />

            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white py-2 rounded-lg font-semibold transition"
            >
              {loading ? "جارٍ الإرسال..." : "إرسال رابط الاستعادة"}
            </button>
          </form>
        </>
      )}

      <p className="mt-4 text-gray-600">
        تذكرت كلمة المرور؟{" "}
        <Link href="/auth/student/login" className="text-blue-700 font-semibold hover:underline">
          تسجيل الدخول
        </Link>
      </p>
    </AuthCard>
  );
}
