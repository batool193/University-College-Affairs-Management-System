"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type RequestStatus = "new" | "in_progress" | "approved" | "rejected";

type RequestItem = {
  id: string;
  studentName: string | null;
  type: string;
  status: RequestStatus;
  createdAt: string | null;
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

type FilterTab = "all" | RequestStatus;

const TABS: { key: FilterTab; label: string }[] = [
  { key: "all", label: "الكل" },
  { key: "new", label: "جديد" },
  { key: "in_progress", label: "قيد المعالجة" },
  { key: "approved", label: "مقبول" },
  { key: "rejected", label: "مرفوض" },
];

export default function RequestsPage() {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");

  useEffect(() => {
    fetch("/api/supervisor/requests")
      .then((r) => r.json())
      .then((d) => setRequests(d.requests ?? []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = activeTab === "all" ? requests : requests.filter((r) => r.status === activeTab);

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">الطلبات</h1>
      <p className="text-gray-600 text-sm">هنا يمكنك إدارة جميع طلبات الطلاب.</p>

      <div className="flex gap-2 flex-wrap">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition ${
              activeTab === tab.key
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-gray-500 text-sm">جاري التحميل...</p>
      ) : filtered.length === 0 ? (
        <p className="text-gray-500 text-sm">لا توجد طلبات في هذه الفئة.</p>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => (
            <div key={req.id} className="bg-white border rounded-lg shadow p-4 hover:shadow-md transition">
              <div className="flex justify-between items-center">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-blue-900">{req.studentName ?? "—"}</h2>
                  <p className="text-gray-700 text-sm">{req.type}</p>
                  <p className="text-gray-500 text-xs">
                    تاريخ التقديم: {req.createdAt ? new Date(req.createdAt).toLocaleDateString("ar-SY") : "—"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-3 py-1 rounded-full text-xs ${STATUS_COLOR[req.status]}`}>
                    {STATUS_LABEL[req.status]}
                  </span>
                  <Link
                    href={`/supervisor/dashboard/requests/${req.id}`}
                    className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                  >
                    عرض الطلب
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
