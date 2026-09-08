"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import {
  CLASS_SECTION_OPTIONS,
  SEMESTER_OPTIONS,
  getAcademicYearLabel,
  getClassSectionLabel,
  getSemesterLabel,
  getSpecializationLabel,
} from "@/lib/academic";
import { toast } from "@/hooks/use-toast";

export default function AddAnnouncementPage() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetSection, setTargetSection] = useState("");
  const [targetSemester, setTargetSemester] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const audienceSummary = useMemo(() => {
    if (!user?.academicYear) return "";
    const parts = [getAcademicYearLabel(user.academicYear)];
    if (user.specialization) parts.push(getSpecializationLabel(user.specialization));
    if (targetSection) parts.push(`الشعبة ${getClassSectionLabel(targetSection)}`);
    if (targetSemester) parts.push(getSemesterLabel(targetSemester));
    return `طلاب: ${parts.join("، ")}`;
  }, [user, targetSection, targetSemester]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/supervisor/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          targetType: "scope",
          targetSection: targetSection || null,
          targetSemester: targetSemester || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "حدث خطأ"); return; }
      toast({ title: "تم نشر الإعلان", description: `تم إشعار ${data.recipientCount} طالب.`, variant: "success" });
      router.push("/supervisor/dashboard/announcements");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white border rounded-lg shadow p-6 space-y-5 max-w-2xl mx-auto"
      >
        <h1 className="text-2xl font-bold text-blue-900">إضافة إعلان جديد</h1>
        <p className="text-gray-600 text-sm">
          يصل إعلانك دائماً لطلاب سنتك الدراسية{user?.specialization ? " وتخصصك" : ""} فقط. يمكنك تضييق الجمهور اختيارياً بشعبة أو فصل دراسي محدد.
        </p>

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">عنوان الإعلان</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="اكتب عنوان الإعلان هنا..."
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">نص الإعلان</label>
          <textarea
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm h-40 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="اكتب نص الإعلان هنا..."
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">الشعبة (اختياري)</label>
          <select
            value={targetSection}
            onChange={(e) => setTargetSection(e.target.value)}
            className="w-full border rounded px-3 py-2 bg-white text-sm"
          >
            <option value="">كل الشُعب</option>
            {CLASS_SECTION_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">الفصل الدراسي (اختياري)</label>
          <select
            value={targetSemester}
            onChange={(e) => setTargetSemester(e.target.value)}
            className="w-full border rounded px-3 py-2 bg-white text-sm"
          >
            <option value="">أي فصل</option>
            {SEMESTER_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {audienceSummary && (
          <p className="text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded px-3 py-2">
            سيصل هذا الإعلان إلى {audienceSummary}.
          </p>
        )}

        <div className="flex items-center justify-between pt-3">
          <Link
            href="/supervisor/dashboard/announcements"
            className="text-gray-600 bg-gray-100 px-4 py-2 rounded hover:bg-gray-200 transition text-sm"
          >
            إلغاء
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition text-sm disabled:opacity-50"
          >
            {submitting ? "جاري النشر..." : "نشر الإعلان"}
          </button>
        </div>
      </form>
    </div>
  );
}
