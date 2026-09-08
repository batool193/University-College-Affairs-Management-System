"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { DashboardCardLink } from "@/components/shared/dashboard-card-link";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import { getAcademicYearLabel, getSpecializationLabel } from "@/lib/academic";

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
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/supervisor/dashboard")
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const stats = data?.stats ?? { newRequests: 0, inProgressRequests: 0, approvedRequests: 0, rejectedRequests: 0 };
  const latestRequests = data?.latestRequests ?? [];
  const latestAnnouncement = data?.latestAnnouncement ?? null;

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader
        title="لوحة تحكم المشرف"
        loading={isPending}
        description={`مرحباً${user?.name ? ` ${user.name}` : ""}، أهلاً بك في منصتك`}
        actions={
          !isPending && user?.academicYear ? (
            <Badge className="bg-blue-100 text-blue-800 border border-blue-200 text-sm px-3 py-1">
              نطاق الإشراف: {getAcademicYearLabel(user.academicYear)}
              {user.specialization ? ` — ${getSpecializationLabel(user.specialization)}` : ""}
            </Badge>
          ) : undefined
        }
      />
      {!isPending && !user?.academicYear && (
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
          لم يتم تحديد نطاق إشراف (سنة دراسية) لحسابك بعد، يرجى التواصل مع إدارة الكلية.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <DashboardCardLink href="/supervisor/dashboard/requests" title="الطلبات الجديدة" titleClassName="text-sm text-gray-500 font-normal">
          {loading ? <Skeleton className="h-7 w-12 mr-auto" /> : <p className="text-2xl font-bold text-blue-700">{stats.newRequests}</p>}
        </DashboardCardLink>
        <DashboardCardLink href="/supervisor/dashboard/requests" title="قيد المعالجة" titleClassName="text-sm text-gray-500 font-normal">
          {loading ? <Skeleton className="h-7 w-12 mr-auto" /> : <p className="text-2xl font-bold text-yellow-600">{stats.inProgressRequests}</p>}
        </DashboardCardLink>
        <DashboardCardLink href="/supervisor/dashboard/requests" title="الطلبات المقبولة" titleClassName="text-sm text-gray-500 font-normal">
          {loading ? <Skeleton className="h-7 w-12 mr-auto" /> : <p className="text-2xl font-bold text-green-700">{stats.approvedRequests}</p>}
        </DashboardCardLink>
        <DashboardCardLink href="/supervisor/dashboard/requests" title="الطلبات المرفوضة" titleClassName="text-sm text-gray-500 font-normal">
          {loading ? <Skeleton className="h-7 w-12 mr-auto" /> : <p className="text-2xl font-bold text-red-700">{stats.rejectedRequests}</p>}
        </DashboardCardLink>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 shadow-sm h-fit">
          <CardHeader className="flex flex-row-reverse items-center justify-between">
            <CardTitle>آخر الطلبات الواردة</CardTitle>
            <Link href="/supervisor/dashboard/requests" className="text-sm text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded">
              عرض كل الطلبات
            </Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-24 w-full" />
            ) : latestRequests.length === 0 ? (
              <p className="text-gray-500 text-sm">لا توجد طلبات حديثة حالياً.</p>
            ) : (
              <div className="space-y-3">
                {latestRequests.map((req) => (
                  <div
                    key={req.id}
                    className="border rounded-lg p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2"
                  >
                    <div className="text-right">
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
                        className="text-sm text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded"
                      >
                        عرض الطلب
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="shadow-sm">
            <CardHeader className="flex flex-row-reverse items-center justify-between">
              <CardTitle>آخر إعلان</CardTitle>
              <Link href="/supervisor/dashboard/announcements" className="text-sm text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded">
                عرض كل الإعلانات
              </Link>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-10 w-full" />
              ) : latestAnnouncement ? (
                <>
                  <p className="font-medium text-gray-800 mb-1">{latestAnnouncement.title}</p>
                  <p className="text-xs text-gray-500">
                    بتاريخ: {latestAnnouncement.createdAt ? new Date(latestAnnouncement.createdAt).toLocaleDateString("ar-SY") : "—"}
                  </p>
                </>
              ) : (
                <p className="text-gray-500 text-sm">لا يوجد أي إعلان منشور حتى الآن.</p>
              )}
            </CardContent>
          </Card>

          <DashboardCardLink href="/supervisor/dashboard/schedule" title="الجدول الدراسي الفصلي">
            <p className="text-sm text-gray-600">عرض الجدول الدراسي للقسم.</p>
          </DashboardCardLink>
        </div>
      </div>
    </div>
  );
}
