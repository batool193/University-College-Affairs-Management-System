"use client";

import { useEffect, useState, useCallback } from "react";
import RequestFields from "@/components/RequestFields";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import {
  REQUEST_TYPE_OPTIONS,
  REQUEST_STATUSES,
  getRequestStatusLabel,
  type RequestStatus,
} from "@/lib/requests";

type RequestItem = {
  id: string;
  studentName: string | null;
  type: string;
  typeLabel: string;
  status: RequestStatus;
  createdAt: string | null;
};

type RequestDetail = RequestItem & {
  responseMessage: string | null;
  fields: Record<string, string>;
  history: { id: string; status: string; note: string | null; createdAt: string | null; changedByName: string | null }[];
};

const STATUS_COLOR: Record<RequestStatus, string> = {
  new: "bg-blue-100 text-blue-800",
  in_progress: "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
};

function formatDateTime(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("ar-SY", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function RequestsPage() {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [fromFilter, setFromFilter] = useState("");
  const [toFilter, setToFilter] = useState("");

  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionType, setActionType] = useState<"accept" | "reject" | "pending" | null>(null);
  const [notificationText, setNotificationText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");

  const loadRequests = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (typeFilter) params.set("type", typeFilter);
    if (fromFilter) params.set("from", fromFilter);
    if (toFilter) params.set("to", toFilter);

    fetch(`/api/supervisor/requests?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setRequests(d.requests ?? []))
      .catch(() => toast({ title: "تعذر تحميل الطلبات", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, [statusFilter, typeFilter, fromFilter, toFilter]);

  useEffect(() => { loadRequests(); }, [loadRequests]);

  const openDetail = async (id: string) => {
    setOpenId(id);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/supervisor/requests/${id}`);
      const data = await res.json();
      if (!res.ok) {
        toast({ title: data.error ?? "تعذر تحميل الطلب", variant: "destructive" });
        setOpenId(null);
        return;
      }
      setDetail(data.request);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setOpenId(null);
    setDetail(null);
    setActionType(null);
    setActionError("");
    setNotificationText("");
  };

  const handleAction = async () => {
    if (!actionType || !detail) return;
    const statusMap = { accept: "approved", reject: "rejected", pending: "in_progress" } as const;
    const status = statusMap[actionType];

    if (status === "rejected" && !notificationText.trim()) {
      setActionError("يجب إدخال سبب الرفض");
      return;
    }

    setSubmitting(true);
    setActionError("");
    try {
      const res = await fetch(`/api/supervisor/requests/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, notificationText: notificationText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "حدث خطأ أثناء التحديث");
        return;
      }
      toast({ title: "تم تحديث حالة الطلب بنجاح", variant: "success" });
      closeDetail();
      loadRequests();
    } catch {
      setActionError("حدث خطأ أثناء التحديث");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">الطلبات</h1>
      <p className="text-gray-600 text-sm">هنا يمكنك إدارة جميع طلبات الطلاب الموكلة إليك.</p>

      <div className="flex flex-wrap gap-3 items-end bg-white border rounded-lg p-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-gray-600">الحالة</label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded px-3 py-1.5 text-sm bg-white min-w-[130px]">
            <option value="">الكل</option>
            {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{getRequestStatusLabel(s)}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-gray-600">نوع الطلب</label>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="border rounded px-3 py-1.5 text-sm bg-white min-w-[150px]">
            <option value="">الكل</option>
            {REQUEST_TYPE_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-gray-600">من تاريخ</label>
          <input type="date" value={fromFilter} onChange={(e) => setFromFilter(e.target.value)} className="border rounded px-3 py-1.5 text-sm" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-gray-600">إلى تاريخ</label>
          <input type="date" value={toFilter} onChange={(e) => setToFilter(e.target.value)} className="border rounded px-3 py-1.5 text-sm" />
        </div>
        {(statusFilter || typeFilter || fromFilter || toFilter) && (
          <button
            onClick={() => { setStatusFilter(""); setTypeFilter(""); setFromFilter(""); setToFilter(""); }}
            className="text-sm text-blue-600 hover:underline"
          >
            إعادة تعيين الفلاتر
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-gray-500 text-sm">جاري التحميل...</p>
      ) : requests.length === 0 ? (
        <p className="text-gray-500 text-sm">لا توجد طلبات مطابقة.</p>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <button
              key={req.id}
              onClick={() => openDetail(req.id)}
              className="w-full text-right bg-white border rounded-lg shadow p-4 hover:shadow-md transition"
            >
              <div className="flex justify-between items-center">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-blue-900">{req.studentName ?? "—"}</h2>
                  <p className="text-gray-700 text-sm">{req.typeLabel}</p>
                  <p className="text-gray-500 text-xs">تاريخ التقديم: {formatDateTime(req.createdAt)}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs ${STATUS_COLOR[req.status]}`}>
                  {getRequestStatusLabel(req.status)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Details + action dialog */}
      <Dialog open={!!openId} onOpenChange={(o) => { if (!o) closeDetail(); }}>
        <DialogContent dir="rtl" className="max-w-lg space-y-4 max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">تفاصيل الطلب</DialogTitle>
          </DialogHeader>

          {detailLoading || !detail ? (
            <p className="text-gray-500 text-sm">جاري التحميل...</p>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-blue-900">{detail.studentName ?? "—"}</h2>
                  <p className="text-gray-700 text-sm">{detail.typeLabel}</p>
                  <p className="text-gray-500 text-xs">تاريخ التقديم: {formatDateTime(detail.createdAt)}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs ${STATUS_COLOR[detail.status]}`}>
                  {getRequestStatusLabel(detail.status)}
                </span>
              </div>

              <RequestFields type={detail.type} fields={detail.fields} />

              {detail.responseMessage && (
                <div className="bg-gray-50 border rounded p-3 text-sm text-gray-700">
                  <p className="font-medium mb-1">آخر رد:</p>
                  <p>{detail.responseMessage}</p>
                </div>
              )}

              <div>
                <h3 className="font-semibold mb-2 text-sm">سجل الحالة</h3>
                <ol className="space-y-2 border-r-2 border-gray-200 pr-3 text-sm">
                  {detail.history.map((h) => (
                    <li key={h.id} className="text-gray-700">
                      <span className="font-medium">{getRequestStatusLabel(h.status)}</span>
                      {" — "}
                      <span className="text-gray-500">{formatDateTime(h.createdAt)}</span>
                      {h.note && <div className="text-gray-600 mt-0.5">{h.note}</div>}
                    </li>
                  ))}
                </ol>
              </div>

              {!actionType ? (
                <div className="border-t pt-4">
                  <h3 className="text-sm font-semibold text-blue-900 mb-3">معالجة الطلب</h3>
                  <div className="flex gap-3">
                    <button onClick={() => setActionType("accept")} className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm">
                      قبول
                    </button>
                    <button onClick={() => setActionType("reject")} className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm">
                      رفض
                    </button>
                    <button onClick={() => setActionType("pending")} className="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600 text-sm">
                      قيد المراجعة
                    </button>
                  </div>
                </div>
              ) : (
                <div className="border-t pt-4 space-y-3">
                  <h3 className="text-sm font-semibold text-blue-900">
                    {actionType === "reject" ? "سبب الرفض (مطلوب)" : "ملاحظة للطالب (اختياري)"}
                  </h3>
                  {actionError && <p className="text-red-600 text-sm">{actionError}</p>}
                  <textarea
                    className="border rounded p-3 w-full h-24 resize-none text-sm"
                    placeholder="اكتب النص الذي سيصل للطالب..."
                    value={notificationText}
                    onChange={(e) => setNotificationText(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleAction}
                      disabled={submitting}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2 rounded disabled:opacity-50 text-sm"
                    >
                      {submitting ? "جاري الإرسال..." : "تأكيد"}
                    </button>
                    <button
                      onClick={() => { setActionType(null); setActionError(""); }}
                      className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded text-sm"
                    >
                      تراجع
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
