"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Pencil, Trash2, Plus } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type Announcement = {
  id: string;
  title: string;
  content: string;
  createdAt: string | null;
  targetCourseName: string | null;
};

export default function AssistantAnnouncementsPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/assistant/announcements")
      .then((r) => r.json())
      .then((d) => setAnnouncements(d.announcements ?? []))
      .finally(() => setLoading(false));
  }, [user]);

  const handleDelete = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا الإعلان؟")) return;
    await fetch(`/api/assistant/announcements/${id}`, { method: "DELETE" });
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-teal-900">الإعلانات</h1>

      {loading ? (
        <p className="text-gray-500 text-sm">جاري التحميل...</p>
      ) : announcements.length === 0 ? (
        <p className="text-gray-500 text-sm">لا يوجد إعلانات حالياً.</p>
      ) : (
        <div className="grid gap-4">
          {announcements.map((a) => (
            <div key={a.id} className="bg-white border shadow rounded-lg p-4 hover:shadow-md transition">
              <h2 className="text-lg font-semibold mb-2">{a.title}</h2>
              <p className="text-gray-700 mb-1 text-sm">
                {a.content.length > 80 ? a.content.slice(0, 80) + "..." : a.content}
              </p>
              {a.targetCourseName && (
                <p className="text-xs text-teal-600 mb-1">المادة: {a.targetCourseName}</p>
              )}
              <p className="text-gray-500 text-xs mb-3">
                {a.createdAt ? new Date(a.createdAt).toLocaleDateString("ar-SY") : ""}
              </p>
              <div className="flex items-center gap-4 text-sm">
                <Link href={`/assistant/dashboard/announcements/${a.id}`} className="text-teal-600 hover:text-teal-800 flex items-center gap-1">
                  <Eye size={16} /> عرض
                </Link>
                <Link href={`/assistant/dashboard/announcements/${a.id}/edit`} className="text-green-600 hover:text-green-800 flex items-center gap-1">
                  <Pencil size={16} /> تعديل
                </Link>
                <button onClick={() => handleDelete(a.id)} className="text-red-600 hover:text-red-800 flex items-center gap-1">
                  <Trash2 size={16} /> حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-center pt-4">
        <Link href="/assistant/dashboard/announcements/new" className="flex items-center gap-2 bg-teal-600 text-white px-6 py-3 rounded hover:bg-teal-700 transition">
          <Plus size={18} />
          إضافة إعلان جديد
        </Link>
      </div>
    </div>
  );
}
