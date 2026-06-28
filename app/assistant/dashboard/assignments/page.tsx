"use client";

import { useEffect, useState } from "react";
import { Eye, Plus } from "lucide-react";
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

export default function AssistantAssignmentsPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/assistant/assignments")
      .then((r) => r.json())
      .then((d) => setAssignments(d.assignments ?? []))
      .finally(() => setLoading(false));
  }, [user]);

  const formatDate = (d: string | null) => d ? new Date(d).toLocaleDateString("ar-SY") : "—";

  return (
    <div dir="rtl">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-teal-900">الوظائف</h1>
        <Link href="/assistant/dashboard/assignments/new" className="flex items-center gap-1 bg-teal-600 text-white px-3 py-2 rounded hover:bg-teal-700 transition text-sm">
          <Plus size={16} /> إضافة وظيفة
        </Link>
      </div>

      {loading ? (
        <p className="text-gray-500 text-sm">جاري التحميل...</p>
      ) : assignments.length === 0 ? (
        <p className="text-gray-500 text-sm">لا توجد وظائف بعد.</p>
      ) : (
        <div className="bg-white shadow rounded-lg">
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
                        <Link href={`/assistant/dashboard/assignments/${a.id}`} className="text-teal-600 hover:text-teal-800">
                          <Eye size={20} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
