"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type Course = {
  id: string;
  name: string;
  code: string | null;
  academicYear: string;
  classSection: string | null;
  semester: string;
  teacherName: string | null;
  lectureCount: number;
};

export default function AssistantCoursesPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/assistant/courses")
      .then((r) => r.json())
      .then((d) => setCourses(d.courses ?? []))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div dir="rtl" className="space-y-6">
      <h1 className="text-2xl font-bold text-teal-900">المواد المكلّف بها</h1>

      {loading ? (
        <p className="text-gray-500 text-sm">جاري التحميل...</p>
      ) : courses.length === 0 ? (
        <p className="text-gray-500 text-sm">لم يتم تكليفك بأي مادة حتى الآن.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <div key={course.id} className="bg-white border shadow rounded-lg p-5 hover:shadow-md transition flex flex-col justify-between">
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
                {course.teacherName && (
                  <p className="text-gray-700 mb-1">
                    <span className="font-medium">الأستاذ:</span> د. {course.teacherName}
                  </p>
                )}
                <p className="text-gray-700 mb-4">
                  <span className="font-medium">عدد المحاضرات:</span> {course.lectureCount}
                </p>
              </div>
              <Link
                href={`/assistant/dashboard/courses/${course.id}`}
                className="mt-auto bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700 transition flex items-center justify-center gap-2"
              >
                <BookOpen size={18} />
                عرض المادة
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
