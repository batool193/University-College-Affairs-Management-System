"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";

type Announcement = {
  id: string;
  title: string;
  content: string;
  createdAt: string | null;
  targetType: string;
  targetYear: string | null;
  targetSection: string | null;
  targetCourseId: string | null;
  targetSemester: string | null;
};

const TARGET_LABELS: Record<string, string> = {
  all: "الكل",
  year: "سنة دراسية",
  section: "شعبة",
  course: "مادة",
  semester: "فصل",
};

export default function AnnouncementDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [ann, setAnn] = useState<Announcement | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/teacher/announcements/${id}`)
      .then((r) => {
        if (!r.ok) { router.push("/teacher/dashboard/announcements"); return null; }
        return r.json();
      })
      .then((d) => { if (d) setAnn(d.announcement); })
      .finally(() => setLoading(false));
  }, [id, router]);

  const handleDelete = async () => {
    if (!confirm("هل أنت متأكد من حذف هذا الإعلان؟")) return;
    await fetch(`/api/teacher/announcements/${id}`, { method: "DELETE" });
    router.push("/teacher/dashboard/announcements");
  };

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;
  if (!ann) return null;

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">عرض الإعلان</h1>

      <div className="bg-white border shadow rounded-lg p-6 space-y-4">
        <h2 className="text-xl font-semibold">{ann.title}</h2>
        <p className="text-gray-700 leading-relaxed">{ann.content}</p>

        <div className="text-sm text-gray-500 space-y-1">
          <p>تاريخ النشر: {ann.createdAt ? new Date(ann.createdAt).toLocaleDateString("ar-SY") : "—"}</p>
          <p>الجمهور: {TARGET_LABELS[ann.targetType] ?? ann.targetType}
            {ann.targetYear ? ` — ${ann.targetYear}` : ""}
            {ann.targetSection ? ` — ${ann.targetSection}` : ""}
            {ann.targetSemester ? ` — الفصل ${ann.targetSemester}` : ""}
          </p>
        </div>

        <div className="flex gap-4 pt-2">
          <Link
            href={`/teacher/dashboard/announcements/${ann.id}/edit`}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition"
          >
            <Pencil size={16} /> تعديل الإعلان
          </Link>
          <button
            onClick={handleDelete}
            className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition"
          >
            <Trash2 size={16} /> حذف الإعلان
          </button>
        </div>
      </div>
    </div>
  );
}
