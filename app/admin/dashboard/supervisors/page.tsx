"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table, TableHeader, TableRow, TableHead, TableBody, TableCell,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";

type SupervisorType = {
  id: string;
  name: string;
  email: string;
  academicYear: string | null;
};

const YEARS = ["السنة الأولى", "السنة الثانية", "السنة الثالثة", "السنة الرابعة", "السنة الخامسة"];

export default function SupervisorsPage() {
  const [supervisors, setSupervisors] = useState<SupervisorType[]>([]);
  const [loading, setLoading] = useState(true);

  const [addName, setAddName] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addPassword, setAddPassword] = useState("");
  const [addYear, setAddYear] = useState(YEARS[0]);
  const [addOpen, setAddOpen] = useState(false);
  const [addError, setAddError] = useState("");
  const [addSubmitting, setAddSubmitting] = useState(false);

  const [editingSupervisor, setEditingSupervisor] = useState<SupervisorType | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editYear, setEditYear] = useState(YEARS[0]);
  const [editError, setEditError] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [deletingSupervisor, setDeletingSupervisor] = useState<SupervisorType | null>(null);

  const loadSupervisors = () =>
    fetch("/api/admin/users?role=supervisor")
      .then((r) => r.json())
      .then((d) => setSupervisors(d.users ?? []))
      .finally(() => setLoading(false));

  useEffect(() => { loadSupervisors(); }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError("");
    if (addPassword.length < 8) { setAddError("كلمة المرور يجب أن تكون 8 أحرف على الأقل"); return; }
    setAddSubmitting(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: addName, email: addEmail, password: addPassword, role: "supervisor", academicYear: addYear }),
      });
      const data = await res.json();
      if (!res.ok) { setAddError(data.error ?? "حدث خطأ"); return; }
      setAddOpen(false);
      setAddName(""); setAddEmail(""); setAddPassword(""); setAddYear(YEARS[0]);
      await loadSupervisors();
    } finally {
      setAddSubmitting(false);
    }
  };

  const openEdit = (sup: SupervisorType) => {
    setEditingSupervisor(sup);
    setEditName(sup.name);
    setEditEmail(sup.email);
    setEditYear(sup.academicYear ?? YEARS[0]);
    setEditError("");
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSupervisor) return;
    setEditError("");
    setEditSubmitting(true);
    try {
      const res = await fetch(`/api/admin/users/${editingSupervisor.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName, email: editEmail, academicYear: editYear }),
      });
      const data = await res.json();
      if (!res.ok) { setEditError(data.error ?? "حدث خطأ"); return; }
      setEditingSupervisor(null);
      await loadSupervisors();
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingSupervisor) return;
    await fetch(`/api/admin/users/${deletingSupervisor.id}`, { method: "DELETE" });
    setDeletingSupervisor(null);
    setSupervisors((prev) => prev.filter((s) => s.id !== deletingSupervisor.id));
  };

  return (
    <div dir="rtl" className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-blue-900">إدارة المشرفين</h1>
          <p className="text-gray-600 text-sm mt-1">إضافة، حذف، وتعديل بيانات المشرفين.</p>
        </div>

        <Dialog open={addOpen} onOpenChange={(o) => { setAddOpen(o); if (!o) setAddError(""); }}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">إضافة مشرف جديد</Button>
          </DialogTrigger>
          <DialogContent dir="rtl" className="space-y-4">
            <DialogHeader dir="rtl" className="flex flex-row-reverse items-center justify-between">
              <DialogTitle dir="rtl" className="text-xl font-bold">إضافة مشرف جديد</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-3">
              {addError && <p className="text-red-600 text-sm">{addError}</p>}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">اسم المشرف</label>
                <input required value={addName} onChange={(e) => setAddName(e.target.value)} className="border p-2 rounded w-full" placeholder="أدخل اسم المشرف" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">البريد الإلكتروني</label>
                <input required type="email" value={addEmail} onChange={(e) => setAddEmail(e.target.value)} className="border p-2 rounded w-full" placeholder="example@email.com" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">كلمة المرور</label>
                <input required type="password" value={addPassword} onChange={(e) => setAddPassword(e.target.value)} className="border p-2 rounded w-full" placeholder="••••••••" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">السنة الدراسية</label>
                <select value={addYear} onChange={(e) => setAddYear(e.target.value)} className="border p-2 rounded w-full bg-white">
                  {YEARS.map((y) => <option key={y}>{y}</option>)}
                </select>
              </div>
              <Button type="submit" disabled={addSubmitting} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                {addSubmitting ? "جاري الإضافة..." : "إضافة المشرف"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="shadow-sm">
        <CardHeader><CardTitle>قائمة المشرفين</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-gray-500 text-sm">جاري التحميل...</p>
          ) : (
            <Table className="text-right table-fixed w-full">
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right whitespace-nowrap">الاسم</TableHead>
                  <TableHead className="text-right whitespace-nowrap">البريد الإلكتروني</TableHead>
                  <TableHead className="text-right whitespace-nowrap">السنة</TableHead>
                  <TableHead className="text-right whitespace-nowrap">الحالة</TableHead>
                  <TableHead className="text-right whitespace-nowrap">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {supervisors.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-gray-500">لا يوجد مشرفون حالياً</TableCell></TableRow>
                ) : supervisors.map((sup) => (
                  <TableRow key={sup.id}>
                    <TableCell className="text-right whitespace-nowrap">{sup.name}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">{sup.email}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">{sup.academicYear ?? "—"}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Badge className="bg-green-600 hover:bg-green-700">نشط</Badge>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" className="px-3">⋮</Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="text-right">
                          <DropdownMenuItem className="cursor-pointer" onClick={() => openEdit(sup)}>تعديل</DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer text-red-600" onClick={() => setDeletingSupervisor(sup)}>حذف</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit dialog */}
      <Dialog open={!!editingSupervisor} onOpenChange={(o) => { if (!o) setEditingSupervisor(null); }}>
        <DialogContent dir="rtl" className="space-y-4">
          <DialogHeader className="flex flex-row-reverse items-center justify-between">
            <DialogTitle className="text-xl font-bold">تعديل بيانات المشرف</DialogTitle>
          </DialogHeader>
          {editingSupervisor && (
            <form onSubmit={handleEdit} className="space-y-3">
              {editError && <p className="text-red-600 text-sm">{editError}</p>}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">اسم المشرف</label>
                <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="border p-2 rounded w-full" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">البريد الإلكتروني</label>
                <input required type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="border p-2 rounded w-full" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">السنة الدراسية</label>
                <select value={editYear} onChange={(e) => setEditYear(e.target.value)} className="border p-2 rounded w-full bg-white">
                  {YEARS.map((y) => <option key={y}>{y}</option>)}
                </select>
              </div>
              <Button type="submit" disabled={editSubmitting} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                {editSubmitting ? "جاري الحفظ..." : "حفظ التعديلات"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deletingSupervisor} onOpenChange={(o) => { if (!o) setDeletingSupervisor(null); }}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold">تأكيد الحذف</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-600">
              هل أنت متأكد من حذف المشرف{" "}
              <span className="font-semibold text-red-600">{deletingSupervisor?.name}</span>؟ لا يمكن التراجع عن هذه العملية.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row-reverse gap-2">
            <AlertDialogCancel className="bg-gray-200 hover:bg-gray-300">إلغاء</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700 text-white" onClick={handleDelete}>حذف</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
