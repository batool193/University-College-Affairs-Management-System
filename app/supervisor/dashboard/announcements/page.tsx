"use client";

import { useEffect, useState } from "react";
import { Eye, Pencil, Trash } from "lucide-react";
import Link from "next/link";

type Announcement = {
  id: string;
  title: string;
  content: string;
  createdAt: string | null;
};

export default function SupervisorAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAnnouncements = () =>
    fetch("/api/supervisor/announcements")
      .then((r) => r.json())
      .then((d) => setAnnouncements(d.announcements ?? []))
      .finally(() => setLoading(false));

  useEffect(() => { loadAnnouncements(); }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا الإعلان؟")) return;
    await fetch(`/api/supervisor/announcements/${id}`, { method: "DELETE" });
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-blue-900">الإعلانات</h1>
        <Link
          href="/supervisor/dashboard/announcements/new"
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition text-sm"
        >
          + إضافة إعلان جديد
        </Link>
      </div>

      {loading ? (
        <p className="text-gray-500 text-sm">جاري التحميل...</p>
      ) : announcements.length === 0 ? (
        <p className="text-gray-500 text-sm">لا يوجد أي إعلان حالياً.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {announcements.map((ann) => (
            <div key={ann.id} className="bg-white border rounded-lg shadow p-4 space-y-3">
              <h2 className="text-lg font-semibold text-blue-900">{ann.title}</h2>
              <p className="text-gray-700 text-sm">{ann.content}</p>
              <p className="text-xs text-gray-500">
                بتاريخ: {ann.createdAt ? new Date(ann.createdAt).toLocaleDateString("ar-SY") : "—"}
              </p>
              <div className="border-t my-2" />
              <div className="flex items-center gap-6 text-sm">
                <Link
                  href={`/supervisor/dashboard/announcements/${ann.id}`}
                  className="flex items-center gap-1 text-blue-600 hover:text-blue-800"
                >
                  <Eye size={16} /><span>عرض</span>
                </Link>
                <Link
                  href={`/supervisor/dashboard/announcements/${ann.id}/edit`}
                  className="flex items-center gap-1 text-green-600 hover:text-green-700"
                >
                  <Pencil size={16} /><span>تعديل</span>
                </Link>
                <button
                  onClick={() => handleDelete(ann.id)}
                  className="flex items-center gap-1 text-red-600 hover:text-red-800"
                >
                  <Trash size={16} /><span>حذف</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
