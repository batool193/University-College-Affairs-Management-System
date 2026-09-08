"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Timetable, type TimetableEntry } from "@/components/schedule/timetable";
import { toast } from "@/hooks/use-toast";
import { DAY_LABELS_AR } from "@/lib/constants";
import { ACADEMIC_YEAR_OPTIONS, SEMESTER_OPTIONS, CLASS_SECTION_OPTIONS, SPECIALIZATION_OPTIONS } from "@/lib/academic";

const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday"] as const;

type Entry = TimetableEntry & { teacherId: string; assistantId: string | null };
type Person = { id: string; name: string };

export default function AdminSchedulePage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [yearFilter, setYearFilter] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [specializationFilter, setSpecializationFilter] = useState("");

  const [teachers, setTeachers] = useState<Person[]>([]);
  const [assistants, setAssistants] = useState<Person[]>([]);

  const [editing, setEditing] = useState<Entry | null>(null);
  const [editDay, setEditDay] = useState("sunday");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [editTeacherId, setEditTeacherId] = useState("");
  const [editAssistantId, setEditAssistantId] = useState("");
  const [editRoom, setEditRoom] = useState("");
  const [editError, setEditError] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (yearFilter) params.set("academicYear", yearFilter);
    if (semesterFilter) params.set("semester", semesterFilter);
    if (sectionFilter) params.set("classSection", sectionFilter);
    if (specializationFilter) params.set("specialization", specializationFilter);
    fetch(`/api/admin/schedule?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setEntries(d.entries ?? []))
      .finally(() => setLoading(false));
  };

  useEffect(load, [yearFilter, semesterFilter, sectionFilter, specializationFilter]);

  useEffect(() => {
    fetch("/api/admin/users?role=teacher&pageSize=200").then((r) => r.json()).then((d) => setTeachers(d.users ?? []));
    fetch("/api/admin/users?role=assistant&pageSize=200").then((r) => r.json()).then((d) => setAssistants(d.users ?? []));
  }, []);

  const openEdit = (entry: Entry) => {
    setEditing(entry);
    setEditDay(entry.dayOfWeek);
    setEditStart(entry.startTime);
    setEditEnd(entry.endTime);
    setEditTeacherId(entry.teacherId);
    setEditAssistantId(entry.assistantId ?? "");
    setEditRoom(entry.room ?? "");
    setEditError("");
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditError("");
    setEditSubmitting(true);
    try {
      const res = await fetch(`/api/admin/schedule/${editing.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayOfWeek: editDay, startTime: editStart, endTime: editEnd,
          teacherId: editTeacherId, assistantId: editAssistantId || null, room: editRoom || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setEditError(data.error ?? "حدث خطأ"); return; }
      toast({ title: "تم تحديث الحصة، وتم إشعار الطلاب والكادر المتأثر", variant: "success" });
      setEditing(null);
      load();
    } catch {
      setEditError("حدث خطأ في الاتصال بالخادم");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteSubmitting(true);
    try {
      const res = await fetch(`/api/admin/schedule/${deleting.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: data.error ?? "تعذر حذف الحصة", variant: "destructive" });
        return;
      }
      toast({ title: "تم حذف الحصة من الجدول", variant: "success" });
      setDeleting(null);
      load();
    } finally {
      setDeleteSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader
        title="عرض الجداول الدراسية"
        description="استعراض جميع الجداول المنشورة، مع إمكانية تعديل أو حذف أي حصة."
        size="md"
      />

      <div className="flex flex-wrap gap-3">
        <Select value={yearFilter || "all"} onValueChange={(v) => setYearFilter(v === "all" ? "" : v)}>
          <SelectTrigger><SelectValue placeholder="السنة الدراسية" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل السنوات</SelectItem>
            {ACADEMIC_YEAR_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={semesterFilter || "all"} onValueChange={(v) => setSemesterFilter(v === "all" ? "" : v)}>
          <SelectTrigger><SelectValue placeholder="الفصل" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الفصول</SelectItem>
            {SEMESTER_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sectionFilter || "all"} onValueChange={(v) => setSectionFilter(v === "all" ? "" : v)}>
          <SelectTrigger><SelectValue placeholder="الشعبة" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الشعب</SelectItem>
            {CLASS_SECTION_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={specializationFilter || "all"} onValueChange={(v) => setSpecializationFilter(v === "all" ? "" : v)}>
          <SelectTrigger><SelectValue placeholder="التخصص" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل التخصصات</SelectItem>
            {SPECIALIZATION_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Timetable
          entries={entries}
          view="week"
          columns={{ teacher: true, assistant: true, room: true, scope: true }}
          emptyMessage="لا توجد حصص مطابقة لعوامل التصفية المحددة."
          renderActions={(e) => (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => openEdit(e as Entry)}>تعديل</Button>
              <Button variant="destructive" size="sm" onClick={() => setDeleting(e as Entry)}>حذف</Button>
            </div>
          )}
        />
      )}

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => { if (!o) setEditing(null); }}>
        <DialogContent dir="rtl" className="space-y-4 text-right">
          <DialogHeader>
            <DialogTitle>تعديل الحصة</DialogTitle>
            <DialogDescription>{editing?.courseName}</DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleEdit} className="space-y-3">
              {editError && <p className="text-red-600 text-sm">{editError}</p>}

              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">اليوم</label>
                <Select value={editDay} onValueChange={setEditDay}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DAY_KEYS.map((dk) => <SelectItem key={dk} value={dk}>{DAY_LABELS_AR[dk]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-sm font-medium">من</label>
                  <Input type="time" value={editStart} onChange={(e) => setEditStart(e.target.value)} required />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-sm font-medium">إلى</label>
                  <Input type="time" value={editEnd} onChange={(e) => setEditEnd(e.target.value)} required />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">الدكتور</label>
                <Select value={editTeacherId} onValueChange={setEditTeacherId}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {teachers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">المعيد (اختياري)</label>
                <Select value={editAssistantId || "none"} onValueChange={(v) => setEditAssistantId(v === "none" ? "" : v)}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">لا يوجد</SelectItem>
                    {assistants.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">القاعة (اختياري)</label>
                <Input value={editRoom} onChange={(e) => setEditRoom(e.target.value)} placeholder="مثال: قاعة 101" />
              </div>

              <Button type="submit" disabled={editSubmitting} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                {editSubmitting ? "جاري الحفظ..." : "حفظ التعديلات"}
              </Button>
              <p className="text-xs text-gray-500">
                سيتم إشعار الطلاب في هذه الشعبة والدكتور/المعيد المعنيين بالتغيير تلقائياً.
              </p>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => { if (!o) setDeleting(null); }}>
        <AlertDialogContent dir="rtl" className="text-right">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد حذف الحصة</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف حصة <span className="font-semibold text-red-600">{deleting?.courseName}</span> من الجدول؟
              سيتم إشعار الطلاب في هذه الشعبة والدكتور/المعيد المعنيين بالحذف.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row-reverse gap-2">
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <Button variant="destructive" disabled={deleteSubmitting} onClick={handleDelete}>
              {deleteSubmitting ? "جاري الحذف..." : "حذف"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
