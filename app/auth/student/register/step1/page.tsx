"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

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

    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ name: name.trim(), email: email.trim(), studentId: studentId.trim() })
    );
    router.push("/auth/student/register/step2");
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-blue-100 px-4">
      <div className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-md text-center">
        <div className="flex justify-center gap-2 mb-6">
          <span className="w-8 h-8 rounded-full bg-blue-600 text-white text-sm font-bold flex items-center justify-center">1</span>
          <span className="w-8 h-8 rounded-full bg-gray-200 text-gray-500 text-sm font-bold flex items-center justify-center">2</span>
          <span className="w-8 h-8 rounded-full bg-gray-200 text-gray-500 text-sm font-bold flex items-center justify-center">3</span>
        </div>

        <h1 className="text-2xl font-bold text-blue-900 mb-6">
          إنشاء حساب طالب
        </h1>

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
            placeholder="الرقم الجامعي"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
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
            className="bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg block mt-4 font-semibold transition"
          >
            التالي
          </button>
        </form>

        <p className="mt-4 text-gray-600">
          لديك حساب بالفعل؟{" "}
          <Link href="/auth/student/login" className="text-blue-700 font-semibold">
            تسجيل الدخول
          </Link>
        </p>
      </div>
    </main>
  );
}
