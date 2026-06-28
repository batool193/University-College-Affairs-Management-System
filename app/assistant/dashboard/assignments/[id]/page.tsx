"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Download } from "lucide-react";

type Submission = {
  id: string;
  studentName: string | null;
  studentStudentId: string | null;
  submittedAt: string | null;
  fileUrl: string | null;
  grade: string | null;
  status: string;
};

type AssignmentData = {
  assignment: {
    id: string;
    title: string;
    description: string | null;
    dueDate: string | null;
    fileUrl: string | null;
    createdAt: string | null;
    courseName: string | null;
  };
  submissions: Submission[];
};

const STATUS_LABELS: Record<string, string> = {
  submitted: "مسلّم", graded: "مقيّم", pending: "لم يسلّم", late: "متأخر", returned: "مُعاد",
};

export default function AssistantAssignmentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<AssignmentData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/assistant/assignments/${id}`)
      .then((r) => {
        if (!r.ok) { router.push("/assistant/dashboard/assignments"); return null; }
        return r.json();
      })
      .then((d) => { if (d) setData(d); })
      .finally(() => setLoading(false));
  }, [id, router]);

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;
  if (!data) return null;

  const { assignment, submissions } = data;
  const formatDate = (d: string | null) => d ? new Date(d).toLocaleDateString("ar-SY") : "—";

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-teal-900">تفاصيل الوظيفة</h1>

      <div className="bg-white shadow rounded-lg p-5 border">
        <h2 className="text-xl font-semibold mb-3">{assignment.title}</h2>
        <div className="space-y-1 text-gray-700 text-sm">
          <p><span className="font-medium">المادة:</span> {assignment.courseName ?? "—"}</p>
          <p><span className="font-medium">تاريخ الإضافة:</span> {formatDate(assignment.createdAt)}</p>
          <p><span className="font-medium">تاريخ التسليم:</span> {formatDate(assignment.dueDate)}</p>
        </div>
      </div>

      {assignment.description && (
        <div className="bg-white shadow rounded-lg p-5 border">
          <h3 className="text-lg font-semibold mb-2">وصف الوظيفة</h3>
          <p className="text-gray-700 leading-relaxed">{assignment.description}</p>
        </div>
      )}

      {assignment.fileUrl && (
        <div className="bg-white shadow rounded-lg p-5 border">
          <h3 className="text-lg font-semibold mb-3">الملف المرفق</h3>
          <a href={assignment.fileUrl} target="_blank" className="flex items-center gap-2 text-teal-600 hover:text-teal-800">
            <Download size={18} /> تنزيل الملف
          </a>
        </div>
      )}

      <div className="bg-white shadow rounded-lg p-5 border">
        <h3 className="text-lg font-semibold mb-4">تسليمات الطلاب ({submissions.length})</h3>
        {submissions.length === 0 ? (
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
                <th className="p-3 font-medium">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((s) => (
                <tr key={s.id} className="border-b hover:bg-gray-50 transition">
                  <td className="p-3">{s.studentName ?? "—"}</td>
                  <td className="p-3">{s.studentStudentId ?? "—"}</td>
                  <td className="p-3">{formatDate(s.submittedAt)}</td>
                  <td className="p-3">
                    {s.fileUrl ? (
                      <a href={s.fileUrl} target="_blank" className="text-teal-600 hover:text-teal-800 flex items-center gap-1">
                        <Download size={16} /> تنزيل
                      </a>
                    ) : "—"}
                  </td>
                  <td className="p-3">{s.grade ?? "—"}</td>
                  <td className="p-3">
                    <span className={`text-sm font-medium ${s.status === "graded" ? "text-green-600" : s.status === "submitted" ? "text-blue-600" : "text-gray-500"}`}>
                      {STATUS_LABELS[s.status] ?? s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex gap-3 justify-start">
        <Link href={`/assistant/dashboard/assignments/${id}/edit`} className="bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700 transition">
          تعديل الوظيفة
        </Link>
        <Link href={`/assistant/dashboard/assignments/${id}/grade`} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition">
          تقييم الوظيفة
        </Link>
      </div>
    </div>
  );
}
