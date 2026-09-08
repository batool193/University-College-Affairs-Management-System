"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { StepIndicator } from "@/components/auth/step-indicator";
import { PasswordInput } from "@/components/auth/password-input";
import { authClient } from "@/lib/auth-client";

export default function StudentRegisterStep3() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const step1 = sessionStorage.getItem("student_register_step1");
    const step2 = sessionStorage.getItem("student_register_step2");
    if (!step1 || !step2) {
      router.replace("/auth/student/register/step1");
    }
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      return;
    }
    if (password !== confirm) {
      setError("كلمتا المرور غير متطابقتين");
      return;
    }

    let step1Data: { name: string; email: string; studentId: string };
    let step2Data: { year: string; classSection: string; specialization: string };

    try {
      step1Data = JSON.parse(sessionStorage.getItem("student_register_step1")!);
      step2Data = JSON.parse(sessionStorage.getItem("student_register_step2")!);
    } catch {
      setError("حدث خطأ في البيانات، يرجى البدء من جديد");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/student/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: step1Data.email,
          password,
          name: step1Data.name,
          studentId: step1Data.studentId,
          academicYear: step2Data.year,
          classSection: step2Data.classSection,
          specialization: step2Data.specialization || "",
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "حدث خطأ أثناء إنشاء الحساب، يرجى المحاولة مجدداً");
        setLoading(false);
        return;
      }

      sessionStorage.removeItem("student_register_step1");
      sessionStorage.removeItem("student_register_step2");

      // The register request above set the session cookie directly via
      // Response headers (not through authClient), so authClient's own
      // in-memory session store still thinks the visitor is signed out.
      // Without this, /student/dashboard/* would render with no user until
      // a full page reload forces a fresh fetch. Pulling the session here
      // (bypassing its cookie cache, since it was just written and a
      // request-scoped cache read could still race the write) syncs the
      // store immediately, exactly like authClient.signIn.email() does on
      // the login page — so the very next client-side navigation already
      // has a populated session.
      await authClient.getSession({ query: { disableCookieCache: true } });

      router.push("/auth/student/register/success");
      router.refresh();
    } catch {
      setError("حدث خطأ أثناء إنشاء الحساب، يرجى المحاولة مجدداً");
      setLoading(false);
    }
  }

  return (
    <AuthCard title="إنشاء كلمة المرور">
      <StepIndicator current={3} />

      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <PasswordInput value={password} onChange={setPassword} placeholder="كلمة المرور (8 أحرف على الأقل)" required />
        <PasswordInput value={confirm} onChange={setConfirm} placeholder="تأكيد كلمة المرور" required />

        {error && (
          <p role="alert" className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white py-2 rounded-lg block mt-4 font-semibold transition"
        >
          {loading ? "جارٍ إنشاء الحساب..." : "إنشاء الحساب"}
        </button>
      </form>

      <p className="mt-4 text-gray-600">
        <Link href="/auth/student/register/step2" className="text-blue-700 font-semibold hover:underline">
          → العودة للخطوة السابقة
        </Link>
      </p>
    </AuthCard>
  );
}
