"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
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

export default function AnnouncementDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [ann, setAnn] = useState<Announcement | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/supervisor/announcements/${id}`)
      .then((r) => {
        if (!r.ok) { router.push("/supervisor/dashboard/announcements"); return null; }
        return r.json();
      })
      .then((d) => { if (d) setAnn(d.announcement); })
      .finally(() => setLoading(false));
  }, [id, router]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/supervisor/announcements/${id}`, { method: "DELETE" });
      if (!res.ok) {
        toast({ title: "تعذر حذف الإعلان", variant: "destructive" });
        return;
      }
      toast({ title: "تم حذف الإعلان", variant: "success" });
      router.push("/supervisor/dashboard/announcements");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;
  if (!ann) return null;

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">عرض الإعلان</h1>

      <div className="bg-white border shadow rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-3">{ann.title}</h2>
        <p className="text-gray-700 leading-relaxed mb-4">{ann.content}</p>

        <div className="text-sm text-gray-500 space-y-1 mb-6">
          <p>تاريخ النشر: {ann.createdAt ? new Date(ann.createdAt).toLocaleDateString("ar-SY") : "—"}</p>
          <p>الجمهور: {describeAnnouncementAudience(ann)}</p>
        </div>

        <div className="flex gap-4">
          <Link
            href={`/supervisor/dashboard/announcements/${ann.id}/edit`}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition"
          >
            <Pencil size={18} /> تعديل الإعلان
          </Link>
          <button
            onClick={() => setConfirmingDelete(true)}
            className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition"
          >
            <Trash2 size={18} /> حذف الإعلان
          </button>
        </div>
      </div>

      <AlertDialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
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
