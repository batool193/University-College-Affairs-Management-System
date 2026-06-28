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

type AnnouncementItem = {
  id: string;
  title: string;
  createdAt: string | null;
};

type DashboardData = {
  stats: {
    newRequests: number;
    inProgressRequests: number;
    approvedRequests: number;
    rejectedRequests: number;
  };
  latestRequests: RequestItem[];
  latestAnnouncement: AnnouncementItem | null;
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

export default function SupervisorDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/supervisor/dashboard")
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;
  }

  const stats = data?.stats ?? { newRequests: 0, inProgressRequests: 0, approvedRequests: 0, rejectedRequests: 0 };
  const latestRequests = data?.latestRequests ?? [];
  const latestAnnouncement = data?.latestAnnouncement ?? null;

  return (
    <div dir="rtl" className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-blue-900 mb-1">لوحة تحكم المشرف</h1>
        <p className="text-gray-600">أهلاً بك في منصتك.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border rounded-lg shadow p-4">
          <p className="text-sm text-gray-500 mb-1">الطلبات الجديدة</p>
          <p className="text-2xl font-bold text-blue-700">{stats.newRequests}</p>
        </div>
        <div className="bg-white border rounded-lg shadow p-4">
          <p className="text-sm text-gray-500 mb-1">قيد المعالجة</p>
          <p className="text-2xl font-bold text-yellow-600">{stats.inProgressRequests}</p>
        </div>
        <div className="bg-white border rounded-lg shadow p-4">
          <p className="text-sm text-gray-500 mb-1">الطلبات المقبولة</p>
          <p className="text-2xl font-bold text-green-700">{stats.approvedRequests}</p>
        </div>
        <div className="bg-white border rounded-lg shadow p-4">
          <p className="text-sm text-gray-500 mb-1">الطلبات المرفوضة</p>
          <p className="text-2xl font-bold text-red-700">{stats.rejectedRequests}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border rounded-lg shadow p-5 h-fit">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-blue-900">آخر الطلبات الواردة</h2>
            <Link href="/supervisor/dashboard/requests" className="text-sm text-blue-600 hover:underline">
              عرض كل الطلبات
            </Link>
          </div>

          {latestRequests.length === 0 ? (
            <p className="text-gray-500 text-sm">لا توجد طلبات حديثة حالياً.</p>
          ) : (
            <div className="space-y-3">
              {latestRequests.map((req) => (
                <div
                  key={req.id}
                  className="border rounded-lg p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2"
                >
                  <div>
                    <p className="font-medium text-gray-800">{req.studentName ?? "—"}</p>
                    <p className="text-sm text-gray-500">{req.type}</p>
                    <p className="text-xs text-gray-400 mt-1">
                      بتاريخ: {req.createdAt ? new Date(req.createdAt).toLocaleDateString("ar-SY") : "—"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs px-2 py-1 rounded-full ${STATUS_COLOR[req.status]}`}>
                      {STATUS_LABEL[req.status]}
                    </span>
                    <Link
                      href={`/supervisor/dashboard/requests/${req.id}`}
                      className="text-sm text-blue-600 hover:underline"
                    >
                      عرض الطلب
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="bg-white border rounded-lg shadow p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-blue-900">آخر إعلان</h2>
              <Link href="/supervisor/dashboard/announcements" className="text-sm text-blue-600 hover:underline">
                عرض كل الإعلانات
              </Link>
            </div>
            {latestAnnouncement ? (
              <>
                <p className="font-medium text-gray-800 mb-1">{latestAnnouncement.title}</p>
                <p className="text-xs text-gray-500">
                  بتاريخ: {latestAnnouncement.createdAt ? new Date(latestAnnouncement.createdAt).toLocaleDateString("ar-SY") : "—"}
                </p>
              </>
            ) : (
              <p className="text-gray-500 text-sm">لا يوجد أي إعلان منشور حتى الآن.</p>
            )}
          </div>

          <div className="bg-white border rounded-lg shadow p-5">
            <h2 className="text-lg font-semibold text-blue-900 mb-3">الجدول الدراسي الفصلي</h2>
            <p className="text-sm text-gray-600 mb-3">عرض الجدول الدراسي للقسم.</p>
            <Link
              href="/supervisor/dashboard/schedule/view"
              className="block text-center bg-blue-600 text-white px-3 py-2 rounded hover:bg-blue-700 transition text-sm"
            >
              عرض الجدول
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
