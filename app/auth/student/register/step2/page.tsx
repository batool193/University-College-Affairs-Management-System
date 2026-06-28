"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const STEP2_KEY = "student_register_step2";

function getStoredField(field: string): string {
  if (typeof window === "undefined") return "";
  try {
    const saved = sessionStorage.getItem(STEP2_KEY);
    if (saved) return JSON.parse(saved)[field] ?? "";
  } catch {}
  return "";
}

export default function StudentRegisterStep2() {
  const router = useRouter();
  const [year, setYear] = useState(() => getStoredField("year"));
  const [classSection, setClassSection] = useState(() => getStoredField("classSection"));
  const [error, setError] = useState("");

  // Guard: must have step1 data — navigation only, no setState here
  useEffect(() => {
    const step1 = sessionStorage.getItem("student_register_step1");
    if (!step1) {
      router.replace("/auth/student/register/step1");
    }
  }, [router]);

  function handleNext(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!year || !classSection) {
      setError("يرجى اختيار السنة الدراسية والشعبة");
      return;
    }

    sessionStorage.setItem(
      STEP2_KEY,
      JSON.stringify({ year, major: "", classSection })
    );
    router.push("/auth/student/register/step3");
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-blue-100 px-4">
      <div className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-md text-center">
        <div className="flex justify-center gap-2 mb-6">
          <span className="w-8 h-8 rounded-full bg-blue-200 text-blue-700 text-sm font-bold flex items-center justify-center">1</span>
          <span className="w-8 h-8 rounded-full bg-blue-600 text-white text-sm font-bold flex items-center justify-center">2</span>
          <span className="w-8 h-8 rounded-full bg-gray-200 text-gray-500 text-sm font-bold flex items-center justify-center">3</span>
        </div>

        <h1 className="text-2xl font-bold text-blue-900 mb-6">
          معلوماتك الدراسية
        </h1>

        <form className="flex flex-col gap-4" onSubmit={handleNext}>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            required
            dir="rtl"
            className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="">اختر السنة الدراسية</option>
            <option value="السنة الأولى">السنة الأولى</option>
            <option value="السنة الثانية">السنة الثانية</option>
            <option value="السنة الثالثة">السنة الثالثة</option>
            <option value="السنة الرابعة">السنة الرابعة</option>
          </select>

          <select
            value={classSection}
            onChange={(e) => setClassSection(e.target.value)}
            required
            dir="rtl"
            className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="">اختر الشعبة</option>
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">C</option>
          </select>

          {error && (
            <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg font-semibold transition block"
          >
            التالي
          </button>
        </form>

        <p className="mt-4 text-gray-600">
          <Link href="/auth/student/register/step1" className="text-blue-700 font-semibold">
            → العودة للخطوة السابقة
          </Link>
        </p>
      </div>
    </main>
  );
}
