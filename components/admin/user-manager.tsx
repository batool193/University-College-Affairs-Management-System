"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";

export type ManagedRole = "student" | "teacher" | "assistant" | "supervisor";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string | null;
  academicYear: string | null;
  classSection: string | null;
  specialization: string | null;
  studentId: string | null;
  isActive: boolean;
  createdAt: string | null;
}

export interface AdminUserDetail extends AdminUserRow {
  courses: { id: string; name: string; code: string | null }[];
}

export interface FormFieldsConfig {
  initialState: (row?: AdminUserRow) => Record<string, string>;
  render: (args: {
    state: Record<string, string>;
    setField: (key: string, value: string) => void;
    mode: "add" | "edit";
  }) => React.ReactNode;
  buildPayload: (state: Record<string, string>, mode: "add" | "edit") => Record<string, unknown>;
}

export interface ManagerFilter {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

export interface UserManagerConfig {
  role: ManagedRole;
  pageTitle: string;
  pageDescription: string;
  addButtonLabel: string;
  searchPlaceholder: string;
  emptyMessage: string;
  columns: { key: string; header: string; render: (row: AdminUserRow) => React.ReactNode }[];
  filters?: ManagerFilter[];
  form: FormFieldsConfig;
  renderDetailExtra?: (detail: AdminUserDetail) => React.ReactNode;
}

const PAGE_SIZE = 10;

export function AdminUserManager({ config }: { config: UserManagerConfig }) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});

  const [addOpen, setAddOpen] = useState(false);
  const [addState, setAddState] = useState<Record<string, string>>(() => config.form.initialState());
  const [addError, setAddError] = useState("");
  const [addSubmitting, setAddSubmitting] = useState(false);

  const [editingRow, setEditingRow] = useState<AdminUserRow | null>(null);
  const [editState, setEditState] = useState<Record<string, string>>({});
  const [editError, setEditError] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [viewingRow, setViewingRow] = useState<AdminUserRow | null>(null);
  const [viewDetail, setViewDetail] = useState<AdminUserDetail | null>(null);
  const [viewLoading, setViewLoading] = useState(false);

  const [deletingRow, setDeletingRow] = useState<AdminUserRow | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const query = useMemo(() => {
    const params = new URLSearchParams();
    params.set("role", config.role);
    params.set("page", String(page));
    params.set("pageSize", String(PAGE_SIZE));
    if (search.trim()) params.set("search", search.trim());
    if (status) params.set("status", status);
    for (const f of config.filters ?? []) {
      if (filterValues[f.key]) params.set(f.key, filterValues[f.key]);
    }
    return params.toString();
  }, [config.role, config.filters, page, search, status, filterValues]);

  const load = () => {
    setLoading(true);
    fetch(`/api/admin/users?${query}`)
      .then((r) => r.json())
      .then((d) => {
        setUsers(d.users ?? []);
        setTotal(d.total ?? 0);
      })
      .catch(() => {
        toast({ title: "تعذر تحميل البيانات", variant: "destructive" });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [search, status, filterValues]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError("");
    setAddSubmitting(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: config.role, ...config.form.buildPayload(addState, "add") }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddError(data.error ?? "حدث خطأ");
        return;
      }
      setAddOpen(false);
      setAddState(config.form.initialState());
      toast({ title: "تمت الإضافة بنجاح", variant: "success" });
      load();
    } catch {
      setAddError("حدث خطأ في الاتصال بالخادم");
    } finally {
      setAddSubmitting(false);
    }
  };

  const openEdit = (row: AdminUserRow) => {
    setEditingRow(row);
    setEditState(config.form.initialState(row));
    setEditError("");
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    setEditError("");
    setEditSubmitting(true);
    try {
      const res = await fetch(`/api/admin/users/${editingRow.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config.form.buildPayload(editState, "edit")),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error ?? "حدث خطأ");
        return;
      }
      setEditingRow(null);
      toast({ title: "تم حفظ التعديلات", variant: "success" });
      load();
    } catch {
      setEditError("حدث خطأ في الاتصال بالخادم");
    } finally {
      setEditSubmitting(false);
    }
  };

  const openView = (row: AdminUserRow) => {
    setViewingRow(row);
    setViewDetail(null);
    setViewLoading(true);
    fetch(`/api/admin/users/${row.id}`)
      .then((r) => r.json())
      .then((d) => setViewDetail(d.user ?? null))
      .finally(() => setViewLoading(false));
  };

  const handleToggleActive = async (row: AdminUserRow) => {
    setBusyId(row.id);
    try {
      const res = await fetch(`/api/admin/users/${row.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: data.error ?? "تعذر تنفيذ العملية", variant: "destructive" });
        return;
      }
      toast({ title: row.isActive ? "تم تعطيل الحساب" : "تم تفعيل الحساب", variant: "success" });
      load();
    } catch {
      toast({ title: "حدث خطأ في الاتصال بالخادم", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const handleResetPassword = async (row: AdminUserRow) => {
    setBusyId(row.id);
    try {
      const res = await fetch(`/api/admin/users/${row.id}/reset-password`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: data.error ?? "تعذر إرسال رابط إعادة التعيين", variant: "destructive" });
        return;
      }
      toast({ title: "تم إرسال رابط إعادة تعيين كلمة المرور إلى بريد المستخدم", variant: "success" });
    } catch {
      toast({ title: "حدث خطأ في الاتصال بالخادم", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deletingRow) return;
    setDeleteError("");
    setDeleteSubmitting(true);
    try {
      const res = await fetch(`/api/admin/users/${deletingRow.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        setDeleteError(data.error ?? "تعذر حذف الحساب");
        return;
      }
      toast({ title: "تم حذف الحساب", variant: "success" });
      setDeletingRow(null);
      load();
    } catch {
      setDeleteError("حدث خطأ في الاتصال بالخادم");
    } finally {
      setDeleteSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-8">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-blue-900">{config.pageTitle}</h1>
          <p className="text-gray-600 text-sm mt-1">{config.pageDescription}</p>
        </div>

        <Dialog
          open={addOpen}
          onOpenChange={(o) => {
            setAddOpen(o);
            if (!o) {
              setAddError("");
              setAddState(config.form.initialState());
            }
          }}
        >
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">{config.addButtonLabel}</Button>
          </DialogTrigger>
          <DialogContent dir="rtl" className="space-y-4 text-right">
            <DialogHeader>
              <DialogTitle>{config.addButtonLabel}</DialogTitle>
              <DialogDescription>يرجى تعبئة الحقول التالية بدقة.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-3">
              {addError && <p className="text-red-600 text-sm">{addError}</p>}
              {config.form.render({
                state: addState,
                setField: (k, v) => setAddState((prev) => ({ ...prev, [k]: v })),
                mode: "add",
              })}
              <Button type="submit" disabled={addSubmitting} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                {addSubmitting ? "جاري الإضافة..." : "إضافة"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>القائمة</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={config.searchPlaceholder}
              className="max-w-xs"
            />
            <Select value={status || "all"} onValueChange={(v) => setStatus(v === "all" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="الحالة" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الحالات</SelectItem>
                <SelectItem value="active">نشط</SelectItem>
                <SelectItem value="inactive">غير نشط</SelectItem>
              </SelectContent>
            </Select>
            {(config.filters ?? []).map((f) => (
              <Select
                key={f.key}
                value={filterValues[f.key] || "all"}
                onValueChange={(v) =>
                  setFilterValues((prev) => ({ ...prev, [f.key]: v === "all" ? "" : v }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder={f.label} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{f.label}: الكل</SelectItem>
                  {f.options.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ))}
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 w-full rounded" />
              ))}
            </div>
          ) : (
            <Table className="text-right table-fixed w-full">
              <TableHeader>
                <TableRow>
                  {config.columns.map((c) => (
                    <TableHead key={c.key} className="text-right whitespace-nowrap">
                      {c.header}
                    </TableHead>
                  ))}
                  <TableHead className="text-right whitespace-nowrap">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={config.columns.length + 1} className="text-center text-gray-500">
                      {config.emptyMessage}
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((row) => (
                    <TableRow key={row.id}>
                      {config.columns.map((c) => (
                        <TableCell key={c.key} className="text-right whitespace-nowrap">
                          {c.render(row)}
                        </TableCell>
                      ))}
                      <TableCell className="text-right whitespace-nowrap">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" className="px-3" disabled={busyId === row.id}>
                              ⋮
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="text-right">
                            <DropdownMenuItem className="cursor-pointer" onClick={() => openView(row)}>
                              عرض التفاصيل
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer" onClick={() => openEdit(row)}>
                              تعديل
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer" onClick={() => handleResetPassword(row)}>
                              إرسال رابط إعادة تعيين كلمة المرور
                            </DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer" onClick={() => handleToggleActive(row)}>
                              {row.isActive ? "تعطيل الحساب" : "تفعيل الحساب"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="cursor-pointer text-red-600"
                              onClick={() => {
                                setDeleteError("");
                                setDeletingRow(row);
                              }}
                            >
                              حذف
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}

          {!loading && total > PAGE_SIZE && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-gray-500">
                الصفحة {page} من {totalPages} — {total} سجل إجمالاً
              </p>
              <div className="flex gap-2">
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  السابق
                </Button>
                <Button
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  التالي
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit dialog */}
      <Dialog open={!!editingRow} onOpenChange={(o) => { if (!o) setEditingRow(null); }}>
        <DialogContent dir="rtl" className="space-y-4 text-right">
          <DialogHeader>
            <DialogTitle>تعديل البيانات</DialogTitle>
            <DialogDescription>{editingRow?.name}</DialogDescription>
          </DialogHeader>
          {editingRow && (
            <form onSubmit={handleEdit} className="space-y-3">
              {editError && <p className="text-red-600 text-sm">{editError}</p>}
              {config.form.render({
                state: editState,
                setField: (k, v) => setEditState((prev) => ({ ...prev, [k]: v })),
                mode: "edit",
              })}
              <Button type="submit" disabled={editSubmitting} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                {editSubmitting ? "جاري الحفظ..." : "حفظ التعديلات"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* View details dialog */}
      <Dialog open={!!viewingRow} onOpenChange={(o) => { if (!o) { setViewingRow(null); setViewDetail(null); } }}>
        <DialogContent dir="rtl" className="space-y-4 text-right">
          <DialogHeader>
            <DialogTitle>تفاصيل الحساب</DialogTitle>
            <DialogDescription>{viewingRow?.name}</DialogDescription>
          </DialogHeader>
          {viewLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : viewDetail ? (
            <div className="space-y-2 text-sm">
              <p><span className="font-semibold">الاسم:</span> {viewDetail.name}</p>
              <p><span className="font-semibold">البريد الإلكتروني:</span> {viewDetail.email}</p>
              <p>
                <span className="font-semibold">الحالة:</span>{" "}
                {viewDetail.isActive ? (
                  <Badge className="bg-green-600 hover:bg-green-700">نشط</Badge>
                ) : (
                  <Badge className="bg-gray-400 hover:bg-gray-500">غير نشط</Badge>
                )}
              </p>
              {config.renderDetailExtra?.(viewDetail)}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">تعذر تحميل التفاصيل</p>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deletingRow} onOpenChange={(o) => { if (!o) { setDeletingRow(null); setDeleteError(""); } }}>
        <AlertDialogContent dir="rtl" className="text-right">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد الحذف</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف <span className="font-semibold text-red-600">{deletingRow?.name}</span>؟
              سيتم رفض الحذف إذا كانت هناك بيانات مرتبطة بهذا الحساب، ويُفضّل حينها استخدام التعطيل بدلاً من الحذف.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-3 py-2">{deleteError}</p>
          )}
          <AlertDialogFooter className="flex flex-row-reverse gap-2">
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            {deleteError && deletingRow ? (
              <Button
                variant="secondary"
                onClick={() => {
                  const row = deletingRow;
                  setDeletingRow(null);
                  setDeleteError("");
                  if (row) handleToggleActive(row);
                }}
              >
                تعطيل الحساب بدلاً من ذلك
              </Button>
            ) : (
              <Button
                variant="destructive"
                disabled={deleteSubmitting}
                onClick={handleDelete}
              >
                {deleteSubmitting ? "جاري الحذف..." : "حذف"}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
