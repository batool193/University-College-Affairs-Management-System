"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import { describeAnnouncementAudience } from "@/lib/audience-display";

type Announcement = {
  id: string;
  title: string;
  content: string;
  authorRole: string;
  authorName: string | null;
  createdAt: string | null;
  targetType: string;
  targetYear: string | null;
  targetSection: string | null;
  targetSemester: string | null;
  targetSpecialization: string | null;
  targetCourseName: string | null;
};

const ROLE_LABEL: Record<string, string> = {
  teacher: "أستاذ",
  supervisor: "مشرف أكاديمي",
  assistant: "معيد",
  admin: "إدارة الكلية",
};

function formatDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("ar-SY", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function StudentAnnouncementsPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Announcement | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    fetch("/api/student/announcements")
      .then((r) => {
        if (!r.ok) throw new Error("failed");
        return r.json();
      })
      .then((d) => setAnnouncements(d.announcements ?? []))
      .catch(() => setError("تعذر تحميل الإعلانات، يرجى المحاولة مرة أخرى."))
      .finally(() => setLoading(false));
  }, [user?.id]);

  return (
    <div className="space-y-6">
      <header className="mb-4 text-right">
        <h1 className="text-3xl font-bold text-blue-900">الإعلانات</h1>
        <p className="text-gray-600 mt-1">أحدث الإعلانات الموجهة لك</p>
      </header>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : error ? (
        <p className="text-red-600 text-right bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>
      ) : announcements.length === 0 ? (
        <p className="text-gray-500 text-right">لا توجد إعلانات حالياً</p>
      ) : (
        announcements.map((a) => (
          <Card key={a.id} className="shadow bg-white text-right">
            <CardHeader>
              <CardTitle className="text-xl text-blue-700">{a.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-gray-700 text-sm">
              <p>
                <span className="font-semibold">الناشر:</span>{" "}
                {a.authorName ?? "—"} ({ROLE_LABEL[a.authorRole] ?? a.authorRole})
              </p>
              <p className="text-blue-700">{describeAnnouncementAudience(a)}</p>
              <p className="text-gray-500">{formatDate(a.createdAt)}</p>
              <Button
                className="mt-2 bg-blue-200 hover:bg-blue-400 text-blue-900"
                onClick={() => { setSelected(a); setOpen(true); }}
              >
                عرض التفاصيل
              </Button>
            </CardContent>
          </Card>
        ))
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="text-right">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold mt-6">{selected?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-4">
            <p>
              <span className="font-semibold">التفاصيل:</span> {selected?.content}
            </p>
            <p>
              <span className="font-semibold">الناشر:</span> {selected?.authorName ?? "—"}
            </p>
            <p>
              <span className="font-semibold">الجمهور:</span> {selected ? describeAnnouncementAudience(selected) : ""}
            </p>
            <p>
              <span className="font-semibold">تاريخ النشر:</span>{" "}
              {formatDate(selected?.createdAt ?? null)}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
