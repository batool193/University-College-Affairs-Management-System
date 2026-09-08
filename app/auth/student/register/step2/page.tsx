"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ACADEMIC_YEAR_OPTIONS,
  CLASS_SECTION_OPTIONS,
  SPECIALIZATION_OPTIONS,
  requiresSpecialization,
} from "@/lib/academic";
import { AuthCard } from "@/components/auth/auth-card";
import { StepIndicator } from "@/components/auth/step-indicator";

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
  const [specialization, setSpecialization] = useState(() => getStoredField("specialization"));
  const [error, setError] = useState("");
  const specializationRequired = requiresSpecialization(year);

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
    if (specializationRequired && !specialization) {
      setError("يرجى اختيار التخصص");
      return;
    }

    sessionStorage.setItem(
      STEP2_KEY,
      JSON.stringify({
        year,
        classSection,
        specialization: specializationRequired ? specialization : "",
      })
    );
    router.push("/auth/student/register/step3");
  }

  return (
    <AuthCard title="معلوماتك الدراسية">
      <StepIndicator current={2} />

      <form className="flex flex-col gap-4" onSubmit={handleNext}>
        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          required
          dir="rtl"
          className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <option value="">اختر السنة الدراسية</option>
          {ACADEMIC_YEAR_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <select
          value={classSection}
          onChange={(e) => setClassSection(e.target.value)}
          required
          dir="rtl"
          className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <option value="">اختر الشعبة</option>
          {CLASS_SECTION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        {specializationRequired && (
          <select
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            required
            dir="rtl"
            className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="">اختر التخصص</option>
            {SPECIALIZATION_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        )}

        {error && (
          <p role="alert" className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2">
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
        <Link href="/auth/student/register/step1" className="text-blue-700 font-semibold hover:underline">
          → العودة للخطوة السابقة
        </Link>
      </p>
    </AuthCard>
  );
}
