"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import { getAcademicYearLabel, getSemesterLabel, getClassSectionLabel } from "@/lib/academic";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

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
      <PageHeader title="المواد المكلّف بها" description="المواد التي تساعد في تدريسها هذا الفصل" size="md" color="teal" />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-lg" />)}
        </div>
      ) : courses.length === 0 ? (
        <p className="text-gray-500 text-sm">لم يتم تكليفك بأي مادة حتى الآن.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <div key={course.id} className="bg-white border shadow-sm rounded-lg p-5 transition-shadow hover:shadow-md flex flex-col justify-between">
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-gray-900">{course.name}</h2>
                {course.code && <p className="text-gray-400 text-xs">{course.code}</p>}
                <div className="pt-2 space-y-1 text-sm text-gray-600">
                  <p><span className="font-medium text-gray-700">السنة:</span> {getAcademicYearLabel(course.academicYear)}</p>
                  {course.classSection && (
                    <p><span className="font-medium text-gray-700">الشعبة:</span> {getClassSectionLabel(course.classSection)}</p>
                  )}
                  <p><span className="font-medium text-gray-700">الفصل:</span> {getSemesterLabel(course.semester)}</p>
                  {course.teacherName && (
                    <p><span className="font-medium text-gray-700">الأستاذ:</span> د. {course.teacherName}</p>
                  )}
                  <p><span className="font-medium text-gray-700">عدد المحاضرات:</span> {course.lectureCount}</p>
                </div>
              </div>
              <Link
                href={`/assistant/dashboard/courses/${course.id}`}
                className="mt-4 bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700 transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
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
