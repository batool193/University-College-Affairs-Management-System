"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Pencil, Trash2, Plus } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { describeAnnouncementAudience } from "@/lib/audience-display";

type Announcement = {
  id: string;
  title: string;
  content: string;
  createdAt: string | null;
  targetType: string;
  targetYear: string | null;
  targetSection: string | null;
  targetSemester: string | null;
  targetSpecialization: string | null;
  targetCourseName: string | null;
};

export default function AnnouncementsPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    fetch("/api/teacher/announcements")
      .then((r) => r.json())
      .then((d) => setAnnouncements(d.announcements ?? []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!user) return;
    load();
  }, [user]);

  const handleDelete = async () => {
    if (!deletingId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/teacher/announcements/${deletingId}`, { method: "DELETE" });
      if (!res.ok) {
        toast({ title: "تعذر حذف الإعلان", variant: "destructive" });
        return;
      }
      setAnnouncements((prev) => prev.filter((a) => a.id !== deletingId));
      toast({ title: "تم حذف الإعلان", variant: "success" });
    } finally {
      setDeleting(false);
      setDeletingId(null);
    }
  };

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">الإعلانات</h1>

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
              <p className="text-xs text-blue-600 mb-1">{describeAnnouncementAudience(a)}</p>
              <p className="text-gray-500 text-xs mb-3">
                {a.createdAt ? new Date(a.createdAt).toLocaleDateString("ar-SY") : ""}
              </p>
              <div className="flex items-center gap-4 text-sm">
                <Link href={`/teacher/dashboard/announcements/${a.id}`} className="text-blue-600 hover:text-blue-800 flex items-center gap-1">
                  <Eye size={16} /> عرض
                </Link>
                <Link href={`/teacher/dashboard/announcements/${a.id}/edit`} className="text-green-600 hover:text-green-800 flex items-center gap-1">
                  <Pencil size={16} /> تعديل
                </Link>
                <button onClick={() => setDeletingId(a.id)} className="text-red-600 hover:text-red-800 flex items-center gap-1">
                  <Trash2 size={16} /> حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-center pt-4">
        <Link href="/teacher/dashboard/announcements/new" className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded hover:bg-blue-700 transition">
          <Plus size={18} />
          إضافة إعلان جديد
        </Link>
      </div>

      <AlertDialog open={!!deletingId} onOpenChange={(o) => { if (!o) setDeletingId(null); }}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد الحذف</AlertDialogTitle>
            <AlertDialogDescription>هل أنت متأكد من حذف هذا الإعلان؟ لا يمكن التراجع عن هذا الإجراء.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row-reverse gap-2">
            <AlertDialogCancel disabled={deleting}>إلغاء</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white">
              {deleting ? "جاري الحذف..." : "حذف"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
