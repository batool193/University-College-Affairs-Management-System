"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
    let step2Data: { year: string; major: string; classSection: string };

    try {
      step1Data = JSON.parse(sessionStorage.getItem("student_register_step1")!);
      step2Data = JSON.parse(sessionStorage.getItem("student_register_step2")!);
    } catch {
      setError("حدث خطأ في البيانات، يرجى البدء من جديد");
      return;
    }

    setLoading(true);

    const { data, error: authError } = await authClient.signUp.email({
      email: step1Data.email,
      password,
      name: step1Data.name,
      studentId: step1Data.studentId,
      academicYear: step2Data.year,
      major: step2Data.major,
      classSection: step2Data.classSection,
    } as Parameters<typeof authClient.signUp.email>[0]);

    if (authError || !data) {
      const msg =
        (authError as { message?: string } | null)?.message ?? "";
      if (msg.toLowerCase().includes("email")) {
        setError("البريد الإلكتروني مسجل بالفعل");
      } else {
        setError("حدث خطأ أثناء إنشاء الحساب، يرجى المحاولة مجدداً");
      }
      setLoading(false);
      return;
    }

    sessionStorage.removeItem("student_register_step1");
    sessionStorage.removeItem("student_register_step2");
    router.push("/auth/student/register/success");
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-blue-100 px-4">
      <div className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-md text-center">
        <div className="flex justify-center gap-2 mb-6">
          <span className="w-8 h-8 rounded-full bg-blue-200 text-blue-700 text-sm font-bold flex items-center justify-center">1</span>
          <span className="w-8 h-8 rounded-full bg-blue-200 text-blue-700 text-sm font-bold flex items-center justify-center">2</span>
          <span className="w-8 h-8 rounded-full bg-blue-600 text-white text-sm font-bold flex items-center justify-center">3</span>
        </div>

        <h1 className="text-2xl font-bold text-blue-900 mb-6">
          إنشاء كلمة المرور
        </h1>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <input
            type="password"
            placeholder="كلمة المرور (8 أحرف على الأقل)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            dir="rtl"
            className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />

          <input
            type="password"
            placeholder="تأكيد كلمة المرور"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            dir="rtl"
            className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />

          {error && (
            <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2">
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
          <Link href="/auth/student/register/step2" className="text-blue-700 font-semibold">
            → العودة للخطوة السابقة
          </Link>
        </p>
      </div>
    </main>
  );
}
