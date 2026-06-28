"use client";

import { useEffect, useState } from "react";
import { Plus, Eye, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type Assignment = {
  id: string;
  title: string;
  courseName: string;
  dueDate: string | null;
  createdAt: string | null;
  submissionCount: number;
};

export default function AssignmentsPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/teacher/assignments")
      .then((r) => r.json())
      .then((d) => setAssignments(d.assignments ?? []))
      .finally(() => setLoading(false));
  }, [user]);

  const handleDelete = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذه الوظيفة؟")) return;
    await fetch(`/api/teacher/assignments/${id}`, { method: "DELETE" });
    setAssignments((prev) => prev.filter((a) => a.id !== id));
  };

  const formatDate = (d: string | null) => d ? new Date(d).toLocaleDateString("ar-SY") : "—";

  return (
    <div dir="rtl">
      <h1 className="text-2xl font-bold text-blue-900 mb-6">الوظائف</h1>

      {loading ? (
        <p className="text-gray-500 text-sm mb-6">جاري التحميل...</p>
      ) : assignments.length === 0 ? (
        <p className="text-gray-500 text-sm mb-6">لا توجد وظائف بعد.</p>
      ) : (
        <div className="bg-white shadow rounded-lg mb-6">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-right min-w-175">
              <thead className="bg-gray-100 border-b">
                <tr>
                  <th className="p-3 font-medium">عنوان الوظيفة</th>
                  <th className="p-3 font-medium">المادة</th>
                  <th className="p-3 font-medium">تاريخ الإضافة</th>
                  <th className="p-3 font-medium">تاريخ التسليم</th>
                  <th className="p-3 font-medium">عدد التسليمات</th>
                  <th className="p-3 font-medium text-center">خيارات</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a.id} className="border-b hover:bg-gray-50 transition">
                    <td className="p-3">{a.title}</td>
                    <td className="p-3">{a.courseName}</td>
                    <td className="p-3">{formatDate(a.createdAt)}</td>
                    <td className="p-3">{formatDate(a.dueDate)}</td>
                    <td className="p-3">{a.submissionCount} طالب</td>
                    <td className="p-3">
                      <div className="flex items-center justify-center gap-3">
                        <Link href={`/teacher/dashboard/assignments/${a.id}`} className="text-blue-600 hover:text-blue-800">
                          <Eye size={20} />
                        </Link>
                        <Link href={`/teacher/dashboard/assignments/${a.id}/edit`} className="text-green-600 hover:text-green-800">
                          <Pencil size={20} />
                        </Link>
                        <button onClick={() => handleDelete(a.id)} className="text-red-600 hover:text-red-800">
                          <Trash2 size={20} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex justify-center">
        <Link href="/teacher/dashboard/assignments/new" className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded hover:bg-blue-700 transition">
          <Plus size={18} />
          إضافة وظيفة جديدة
        </Link>
      </div>
    </div>
  );
}
