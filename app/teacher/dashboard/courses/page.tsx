"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, BookOpen } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type Course = {
  id: string;
  name: string;
  code: string | null;
  academicYear: string;
  classSection: string | null;
  semester: string;
  lectureCount: number;
};

export default function CoursesPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/teacher/courses")
      .then((r) => r.json())
      .then((d) => setCourses(d.courses ?? []))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-900">المواد</h1>

      {loading ? (
        <p className="text-gray-500 text-sm">جاري التحميل...</p>
      ) : courses.length === 0 ? (
        <p className="text-gray-500 text-sm">لا توجد مواد مسجلة بعد.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <div
              key={course.id}
              className="bg-white border shadow rounded-lg p-5 hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <h2 className="text-lg font-semibold mb-1">{course.name}</h2>
                {course.code && <p className="text-gray-500 text-xs mb-2">{course.code}</p>}
                <p className="text-gray-700 mb-1">
                  <span className="font-medium">السنة:</span> {course.academicYear}
                </p>
                {course.classSection && (
                  <p className="text-gray-700 mb-1">
                    <span className="font-medium">الشعبة:</span> {course.classSection}
                  </p>
                )}
                <p className="text-gray-700 mb-1">
                  <span className="font-medium">الفصل:</span> {course.semester}
                </p>
                <p className="text-gray-700 mb-4">
                  <span className="font-medium">عدد المحاضرات:</span> {course.lectureCount}
                </p>
              </div>
              <Link
                href={`/teacher/dashboard/courses/${course.id}`}
                className="mt-auto bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition flex items-center justify-center gap-2"
              >
                <BookOpen size={18} />
                عرض المادة
              </Link>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-center pt-4">
        <Link
          href="/teacher/dashboard/courses/new"
          className="flex items-center gap-2 bg-green-600 text-white px-6 py-3 rounded hover:bg-green-700 transition"
        >
          <Plus size={18} />
          إضافة مادة جديدة
        </Link>
      </div>
    </div>
  );
}
