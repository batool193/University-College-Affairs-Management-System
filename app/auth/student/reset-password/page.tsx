"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "@/components/auth/auth-card";
import { PasswordInput } from "@/components/auth/password-input";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const tokenError = searchParams.get("error");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (tokenError || !token) {
    return (
      <div className="text-center">
        <p className="text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-4">
          رابط إعادة التعيين غير صالح أو منتهي الصلاحية.
        </p>
        <Link href="/auth/student/forget-password" className="text-blue-700 font-semibold hover:underline">
          طلب رابط جديد
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="text-center">
        <p className="text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3 mb-4">
          تم تعيين كلمة المرور الجديدة بنجاح. تم تسجيل خروجك من جميع الأجهزة الأخرى لحمايتك.
        </p>
        <Link href="/auth/student/login" className="text-blue-700 font-semibold hover:underline">
          تسجيل الدخول
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError("");

    if (password.length < 8) {
      setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      return;
    }
    if (password !== confirm) {
      setError("كلمتا المرور غير متطابقتين");
      return;
    }

    setLoading(true);
    const { error: resetError } = await authClient.resetPassword({
      newPassword: password,
      token: token as string,
    });

    if (resetError) {
      setError("رابط إعادة التعيين غير صالح أو منتهي الصلاحية");
      setLoading(false);
      return;
    }

    setLoading(false);
    setDone(true);
    setTimeout(() => router.push("/auth/student/login"), 3000);
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <PasswordInput value={password} onChange={setPassword} placeholder="كلمة المرور الجديدة (8 أحرف على الأقل)" required />
      <PasswordInput value={confirm} onChange={setConfirm} placeholder="تأكيد كلمة المرور" required />

      {error && (
        <p role="alert" className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white py-2 rounded-lg font-semibold transition"
      >
        {loading ? "جارٍ الحفظ..." : "تعيين كلمة المرور"}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthCard title="تعيين كلمة مرور جديدة">
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthCard>
  );
}
