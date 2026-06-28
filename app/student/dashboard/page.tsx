"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type DashboardData = {
  announcements: { id: string; title: string; content: string; authorRole: string; createdAt: string | null; authorName: string | null }[];
  todaySchedule: { id: string; startTime: string; endTime: string; room: string | null; courseName: string | null }[];
  todayDayName: string;
  upcomingAssignments: { id: string; title: string; courseName: string; dueDate: string | null }[];
  requestStats: { total: number; new: number; inProgress: number; approved: number; rejected: number };
  unreadCount: number;
};

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("ar-SY", { year: "numeric", month: "short", day: "numeric" });
}

export default function StudentDashboard() {
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/student/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [user?.id]);

  return (
    <div dir="rtl" className="space-y-6">
      <header className="text-right">
        <h1 className="text-3xl font-bold text-blue-900">لوحة تحكم الطالب</h1>
        {isPending ? (
          <Skeleton className="h-5 w-48 mt-1" />
        ) : (
          <p className="text-gray-600 mt-1">
            مرحباً{user?.name ? ` ${user.name}` : ""}، أهلاً بك في منصتك الجامعية
          </p>
        )}
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">

        {/* الإعلانات */}
        <Card className="shadow hover:shadow-lg transition">
          <CardHeader>
            <CardTitle className="text-right">الإعلانات الأخيرة</CardTitle>
          </CardHeader>
          <CardContent className="text-right text-sm space-y-2">
            {loading ? (
              <Skeleton className="h-4 w-full" />
            ) : data?.announcements.length ? (
              data.announcements.map((a) => (
                <div key={a.id} className="border-b pb-2 last:border-0">
                  <p className="font-medium text-blue-800">{a.title}</p>
                  <p className="text-gray-500 text-xs">{formatDate(a.createdAt)}</p>
                </div>
              ))
            ) : (
              <p className="text-gray-500">لا يوجد إعلانات حالياً</p>
            )}
          </CardContent>
        </Card>

        {/* محاضرات اليوم */}
        <Card className="shadow hover:shadow-lg transition">
          <CardHeader>
            <CardTitle className="text-right">
              محاضرات اليوم{data?.todayDayName ? ` – ${data.todayDayName}` : ""}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-right text-sm space-y-2">
            {loading ? (
              <Skeleton className="h-4 w-full" />
            ) : data?.todaySchedule.length ? (
              data.todaySchedule.map((s) => (
                <div key={s.id} className="border-b pb-2 last:border-0">
                  <p className="font-medium text-blue-800">{s.courseName}</p>
                  <p className="text-gray-600">
                    {s.startTime} – {s.endTime}
                    {s.room ? ` | قاعة ${s.room}` : ""}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-gray-500">لا توجد محاضرات اليوم</p>
            )}
          </CardContent>
        </Card>

        {/* الوظائف القادمة */}
        <Card className="shadow hover:shadow-lg transition">
          <CardHeader>
            <CardTitle className="text-right">الوظائف القادمة</CardTitle>
          </CardHeader>
          <CardContent className="text-right text-sm space-y-2">
            {loading ? (
              <Skeleton className="h-4 w-full" />
            ) : data?.upcomingAssignments.length ? (
              data.upcomingAssignments.map((a) => (
                <div key={a.id} className="border-b pb-2 last:border-0">
                  <p className="font-medium text-blue-800">{a.title}</p>
                  <p className="text-gray-600 text-xs">
                    {a.courseName}
                    {a.dueDate ? ` – موعد التسليم: ${formatDate(a.dueDate)}` : ""}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-gray-500">لا توجد وظائف حالياً</p>
            )}
          </CardContent>
        </Card>

        {/* الطلبات */}
        <Card className="shadow hover:shadow-lg transition">
          <CardHeader>
            <CardTitle className="text-right">حالة الطلبات</CardTitle>
          </CardHeader>
          <CardContent className="text-right text-sm space-y-1">
            {loading ? (
              <Skeleton className="h-4 w-full" />
            ) : data?.requestStats ? (
              <>
                <p>
                  <span className="font-medium">إجمالي:</span> {data.requestStats.total}
                </p>
                {data.requestStats.new > 0 && (
                  <p>
                    <span className="text-yellow-600 font-medium">قيد المراجعة:</span>{" "}
                    {data.requestStats.new}
                  </p>
                )}
                {data.requestStats.inProgress > 0 && (
                  <p>
                    <span className="text-blue-600 font-medium">قيد الإجراء:</span>{" "}
                    {data.requestStats.inProgress}
                  </p>
                )}
                {data.requestStats.approved > 0 && (
                  <p>
                    <span className="text-green-600 font-medium">موافق عليها:</span>{" "}
                    {data.requestStats.approved}
                  </p>
                )}
                {data.requestStats.rejected > 0 && (
                  <p>
                    <span className="text-red-600 font-medium">مرفوضة:</span>{" "}
                    {data.requestStats.rejected}
                  </p>
                )}
                {data.requestStats.total === 0 && (
                  <p className="text-gray-500">لا توجد طلبات مقدمة</p>
                )}
              </>
            ) : null}
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
