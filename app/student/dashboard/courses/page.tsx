"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type CourseItem = {
  id: string;
  name: string;
  code: string | null;
  teacherName: string | null;
  lectureCount: number;
};

export default function CoursesPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/student/courses")
      .then((r) => r.json())
      .then((d) => setCourses(d.courses ?? []))
      .finally(() => setLoading(false));
  }, [user?.id]);

  return (
    <div className="space-y-6 text-right">
      <h1 className="text-3xl font-bold text-blue-900">المواد</h1>
      <p className="text-gray-600">مواد الفصل الدراسي الحالي</p>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40 rounded-lg" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <p className="text-gray-500">لا توجد مواد مسجلة للفصل الحالي</p>
      ) : (
        <div dir="rtl" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <Card key={course.id} className="shadow bg-white">
              <CardHeader>
                <CardTitle className="text-xl text-blue-700">{course.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-gray-700">
                {course.code && <p>الرمز: {course.code}</p>}
                <p>الدكتور: {course.teacherName ?? "—"}</p>
                <p>عدد المحاضرات: {course.lectureCount}</p>
                <Link href={`/student/dashboard/courses/${course.id}`}>
                  <Button className="mt-3 bg-blue-200 text-blue-900 hover:bg-blue-300 w-full">
                    عرض المادة
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
