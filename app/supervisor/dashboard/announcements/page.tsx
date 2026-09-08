"use client";

import { useEffect, useState } from "react";
import { Eye, Pencil, Trash } from "lucide-react";
import Link from "next/link";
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
};

export default function SupervisorAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAnnouncements = () =>
    fetch("/api/supervisor/announcements")
      .then((r) => r.json())
      .then((d) => setAnnouncements(d.announcements ?? []))
      .finally(() => setLoading(false));

  useEffect(() => { loadAnnouncements(); }, []);

  const handleDelete = async () => {
    if (!deletingId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/supervisor/announcements/${deletingId}`, { method: "DELETE" });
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
              <p className="text-xs text-blue-600">{describeAnnouncementAudience(ann)}</p>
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
                  onClick={() => setDeletingId(ann.id)}
                  className="flex items-center gap-1 text-red-600 hover:text-red-800"
                >
                  <Trash size={16} /><span>حذف</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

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
