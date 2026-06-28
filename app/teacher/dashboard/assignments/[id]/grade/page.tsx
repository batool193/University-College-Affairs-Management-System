"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Download } from "lucide-react";

type Submission = {
  id: string;
  studentName: string | null;
  studentStudentId: string | null;
  submittedAt: string | null;
  fileUrl: string | null;
  grade: string | null;
  feedback: string | null;
};

export default function GradeAssignmentPage() {
  const { id: assignmentId } = useParams<{ id: string }>();
  const router = useRouter();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [grades, setGrades] = useState<Record<string, string>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!assignmentId) return;
    fetch(`/api/teacher/assignments/${assignmentId}`)
      .then((r) => r.json())
      .then((d) => {
        const subs: Submission[] = d.submissions ?? [];
        setSubmissions(subs);
        const initialGrades: Record<string, string> = {};
        const initialFeedbacks: Record<string, string> = {};
        for (const s of subs) {
          initialGrades[s.id] = s.grade ?? "";
          initialFeedbacks[s.id] = s.feedback ?? "";
        }
        setGrades(initialGrades);
        setFeedbacks(initialFeedbacks);
      })
      .finally(() => setLoading(false));
  }, [assignmentId]);

  const handleSave = async () => {
    setSaving(true);
    const gradesPayload = submissions
      .filter((s) => s.fileUrl)
      .map((s) => ({ submissionId: s.id, grade: grades[s.id] ?? "", feedback: feedbacks[s.id] ?? "" }));

    await fetch(`/api/teacher/assignments/${assignmentId}/grade`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grades: gradesPayload }),
    });
    setSaving(false);
    setSuccess(true);
    setTimeout(() => router.push(`/teacher/dashboard/assignments/${assignmentId}`), 1200);
  };

  const formatDate = (d: string | null) => d ? new Date(d).toLocaleDateString("ar-SY") : "—";

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">تقييم الوظيفة</h1>

      {success && <p className="text-green-600 font-medium">تم حفظ التقييمات بنجاح</p>}

      <div className="bg-white shadow rounded-lg p-5 border">
        <h3 className="text-lg font-semibold mb-4">علامات الطلاب</h3>

        {submissions.filter((s) => s.fileUrl).length === 0 ? (
          <p className="text-gray-500 text-sm">لا توجد تسليمات بعد.</p>
        ) : (
          <table className="w-full text-right">
            <thead className="bg-gray-100 border-b">
              <tr>
                <th className="p-3 font-medium">اسم الطالب</th>
                <th className="p-3 font-medium">الرقم الجامعي</th>
                <th className="p-3 font-medium">تاريخ التسليم</th>
                <th className="p-3 font-medium">الملف</th>
                <th className="p-3 font-medium">العلامة</th>
                <th className="p-3 font-medium">ملاحظات</th>
              </tr>
            </thead>
            <tbody>
              {submissions
                .filter((s) => s.fileUrl)
                .map((s) => (
                  <tr key={s.id} className="border-b hover:bg-gray-50 transition">
                    <td className="p-3">{s.studentName ?? "—"}</td>
                    <td className="p-3">{s.studentStudentId ?? "—"}</td>
                    <td className="p-3">{formatDate(s.submittedAt)}</td>
                    <td className="p-3">
                      <a href={s.fileUrl!} target="_blank" className="text-blue-600 hover:text-blue-800 flex items-center gap-1">
                        <Download size={16} /> تنزيل
                      </a>
                    </td>
                    <td className="p-3">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        className="border rounded px-3 py-1 w-24"
                        placeholder="0 - 100"
                        value={grades[s.id] ?? ""}
                        onChange={(e) => setGrades((prev) => ({ ...prev, [s.id]: e.target.value }))}
                      />
                    </td>
                    <td className="p-3">
                      <input
                        type="text"
                        className="border rounded px-3 py-1 w-40"
                        placeholder="ملاحظة..."
                        value={feedbacks[s.id] ?? ""}
                        onChange={(e) => setFeedbacks((prev) => ({ ...prev, [s.id]: e.target.value }))}
                      />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex justify-center">
        <button
          onClick={handleSave}
          disabled={saving}
          className="bg-green-600 text-white px-6 py-3 rounded hover:bg-green-700 transition disabled:opacity-50"
        >
          {saving ? "جاري الحفظ..." : "حفظ التقييمات"}
        </button>
      </div>
    </div>
  );
}
