"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type DashboardData = {
  courseCount: number;
  announcements: { id: string; title: string; createdAt: string | null }[];
  todaySchedule: { id: string; startTime: string; endTime: string; room: string | null; academicYear: string; classSection: string; courseName: string | null }[];
  todayDayName: string;
  pendingSubmissions: number;
  recentAssignments: { id: string; title: string; courseName: string; dueDate: string | null }[];
};

export default function TeacherDashboard() {
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const userName = user?.name ?? "";

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/teacher/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div dir="rtl" className="space-y-6">
      <header className="text-right">
        <h1 className="text-3xl font-bold text-blue-900">لوحة تحكم الأستاذ الجامعي</h1>
        {isPending ? (
          <Skeleton className="h-5 w-48 mt-1" />
        ) : (
          <p className="text-gray-600 mt-1">
            مرحباً{userName ? ` د. ${userName}` : ""}، أهلاً بك في منصتك الجامعية
          </p>
        )}
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {/* المواد */}
        <Card className="shadow hover:shadow-lg transition">
          <CardHeader>
            <CardTitle className="text-right">المواد الدراسية</CardTitle>
          </CardHeader>
          <CardContent className="text-right">
            {loading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <p className="text-3xl font-bold text-blue-700">{data?.courseCount ?? 0}</p>
            )}
            <p className="text-gray-500 text-sm mt-1">مادة مسجلة</p>
          </CardContent>
        </Card>

        {/* محاضرات اليوم */}
        <Card className="shadow hover:shadow-lg transition">
          <CardHeader>
            <CardTitle className="text-right">
              محاضرات اليوم {data?.todayDayName ? `— ${data.todayDayName}` : ""}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-right space-y-2">
            {loading ? (
              <Skeleton className="h-10 w-full" />
            ) : !data?.todaySchedule.length ? (
              <p className="text-gray-500 text-sm">لا توجد محاضرات اليوم</p>
            ) : (
              data.todaySchedule.map((s) => (
                <div key={s.id} className="border rounded p-2 text-sm">
                  <p className="font-medium">{s.courseName ?? "—"}</p>
                  <p className="text-gray-600">{s.startTime} – {s.endTime} {s.room ? `| ${s.room}` : ""}</p>
                  <p className="text-gray-500 text-xs">{s.academicYear} — {s.classSection}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* التسليمات */}
        <Card className="shadow hover:shadow-lg transition">
          <CardHeader>
            <CardTitle className="text-right">التسليمات</CardTitle>
          </CardHeader>
          <CardContent className="text-right">
            {loading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <p className="text-3xl font-bold text-yellow-600">{data?.pendingSubmissions ?? 0}</p>
            )}
            <p className="text-gray-500 text-sm mt-1">تسليم مستلم</p>
          </CardContent>
        </Card>

        {/* الإعلانات الأخيرة */}
        <Card className="shadow hover:shadow-lg transition md:col-span-2 xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-right">آخر الإعلانات</CardTitle>
          </CardHeader>
          <CardContent className="text-right space-y-2">
            {loading ? (
              <Skeleton className="h-16 w-full" />
            ) : !data?.announcements.length ? (
              <p className="text-gray-500 text-sm">لا يوجد إعلانات حالياً</p>
            ) : (
              data.announcements.map((a) => (
                <div key={a.id} className="border rounded p-3 text-sm">
                  <p className="font-medium">{a.title}</p>
                  <p className="text-gray-500 text-xs mt-1">
                    {a.createdAt ? new Date(a.createdAt).toLocaleDateString("ar-SY") : ""}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* آخر الوظائف */}
        <Card className="shadow hover:shadow-lg transition">
          <CardHeader>
            <CardTitle className="text-right">آخر الوظائف</CardTitle>
          </CardHeader>
          <CardContent className="text-right space-y-2">
            {loading ? (
              <Skeleton className="h-16 w-full" />
            ) : !data?.recentAssignments.length ? (
              <p className="text-gray-500 text-sm">لا توجد وظائف حالياً</p>
            ) : (
              data.recentAssignments.map((a) => (
                <div key={a.id} className="border rounded p-2 text-sm">
                  <p className="font-medium">{a.title}</p>
                  <p className="text-gray-500 text-xs">{a.courseName}</p>
                  {a.dueDate && (
                    <p className="text-gray-400 text-xs">
                      التسليم: {new Date(a.dueDate).toLocaleDateString("ar-SY")}
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
