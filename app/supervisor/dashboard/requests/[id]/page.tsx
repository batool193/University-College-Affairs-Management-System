"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import RequestFields from "@/components/RequestFields";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type RequestStatus = "new" | "in_progress" | "approved" | "rejected";

type RequestData = {
  id: string;
  studentName: string | null;
  type: string;
  status: RequestStatus;
  createdAt: string | null;
  responseMessage: string | null;
  fields: Record<string, unknown>;
};

const STATUS_LABEL: Record<RequestStatus, string> = {
  new: "جديد",
  in_progress: "قيد المعالجة",
  approved: "مقبول",
  rejected: "مرفوض",
};

const STATUS_COLOR: Record<RequestStatus, string> = {
  new: "bg-blue-100 text-blue-800",
  in_progress: "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
};

export default function RequestDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [req, setReq] = useState<RequestData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionType, setActionType] = useState<"accept" | "reject" | "pending" | null>(null);
  const [notificationText, setNotificationText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    fetch(`/api/supervisor/requests/${id}`)
      .then((r) => {
        if (!r.ok) { router.push("/supervisor/dashboard/requests"); return null; }
        return r.json();
      })
      .then((d) => { if (d) setReq(d.request); })
      .finally(() => setLoading(false));
  }, [id, router]);

  const handleAction = async () => {
    if (!notificationText.trim()) { setError("الرجاء كتابة نص الإشعار"); return; }
    setSubmitting(true);
    setError("");
    try {
      const statusMap = { accept: "approved", reject: "rejected", pending: "in_progress" } as const;
      const status = statusMap[actionType!];
      const res = await fetch(`/api/supervisor/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, notificationText: notificationText.trim() }),
      });
      if (!res.ok) { setError("حدث خطأ أثناء التحديث"); return; }
      setNotificationText("");
      setActionType(null);
      router.push("/supervisor/dashboard/requests");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;
  if (!req) return null;

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">عرض الطلب</h1>

      <div className="bg-white border rounded-lg shadow p-6 space-y-4">
        <div className="flex justify-between items-start">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-blue-900">{req.studentName ?? "—"}</h2>
            <p className="text-gray-700 text-sm">{req.type}</p>
            <p className="text-gray-500 text-xs">
              تاريخ التقديم: {req.createdAt ? new Date(req.createdAt).toLocaleDateString("ar-SY") : "—"}
            </p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs ${STATUS_COLOR[req.status]}`}>
            {STATUS_LABEL[req.status]}
          </span>
        </div>

        <RequestFields type={req.type} fields={req.fields as Record<string, string>} />

        {req.responseMessage && (
          <div className="bg-gray-50 border rounded p-3 text-sm text-gray-700">
            <p className="font-medium mb-1">الرد السابق:</p>
            <p>{req.responseMessage}</p>
          </div>
        )}

        <div className="mt-6 border-t pt-4">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">معالجة الطلب</h3>
          <div className="flex gap-3">
            <button
              onClick={() => setActionType("accept")}
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
            >
              قبول
            </button>
            <button
              onClick={() => setActionType("reject")}
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
            >
              رفض
            </button>
            <button
              onClick={() => setActionType("pending")}
              className="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600 text-sm"
            >
              قيد المراجعة
            </button>
          </div>
        </div>
      </div>

      <Dialog open={!!actionType} onOpenChange={() => { setActionType(null); setError(""); setNotificationText(""); }}>
        <DialogContent dir="rtl" className="space-y-4">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold mt-6">كتابة إشعار للطالب</DialogTitle>
          </DialogHeader>

          {error && <p className="text-red-600 text-sm">{error}</p>}

          <textarea
            className="border rounded p-3 w-full h-32 resize-none"
            placeholder="اكتب نص الإشعار الذي سيصل للطالب..."
            value={notificationText}
            onChange={(e) => setNotificationText(e.target.value)}
          />

          <button
            onClick={handleAction}
            disabled={submitting}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded disabled:opacity-50"
          >
            {submitting ? "جاري الإرسال..." : "إرسال الإشعار"}
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
