"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { StepIndicator } from "@/components/auth/step-indicator";
import { validateStudentId, STUDENT_ID_MAX_LENGTH } from "@/lib/validation";

const STORAGE_KEY = "student_register_step1";

function getStoredField(field: string): string {
  if (typeof window === "undefined") return "";
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved)[field] ?? "";
  } catch {}
  return "";
}

export default function StudentRegisterStep1() {
  const router = useRouter();
  const [name, setName] = useState(() => getStoredField("name"));
  const [email, setEmail] = useState(() => getStoredField("email"));
  const [studentId, setStudentId] = useState(() => getStoredField("studentId"));
  const [error, setError] = useState("");

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!name.trim() || !email.trim() || !studentId.trim()) {
      setError("يرجى ملء جميع الحقول");
      return;
    }

    const studentIdError = validateStudentId(studentId);
    if (studentIdError) {
      setError(studentIdError);
      return;
    }

    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ name: name.trim(), email: email.trim(), studentId: studentId.trim() })
    );
    router.push("/auth/student/register/step2");
  }

  return (
    <AuthCard title="إنشاء حساب طالب">
      <StepIndicator current={1} />

      <form className="flex flex-col gap-4" onSubmit={handleNext}>
        <input
          type="text"
          placeholder="الاسم الثلاثي الكامل"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          dir="rtl"
          className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        <input
          type="email"
          placeholder="البريد الإلكتروني"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          dir="rtl"
          className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        <input
          type="text"
          inputMode="numeric"
          placeholder="الرقم الجامعي (أرقام فقط)"
          value={studentId}
          onChange={(e) => setStudentId(e.target.value.replace(/[^0-9]/g, "").slice(0, STUDENT_ID_MAX_LENGTH))}
          required
          dir="rtl"
          className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        {error && (
          <p role="alert" className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg block mt-4 font-semibold transition"
        >
          التالي
        </button>
      </form>

      <p className="mt-4 text-gray-600">
        لديك حساب بالفعل؟{" "}
        <Link href="/auth/student/login" className="text-blue-700 font-semibold hover:underline">
          تسجيل الدخول
        </Link>
      </p>
    </AuthCard>
  );
}
