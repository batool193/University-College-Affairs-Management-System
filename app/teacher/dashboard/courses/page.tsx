import Link from "next/link";
import { Plus, BookOpen } from "lucide-react";
import { getAcademicYearLabel, getSemesterLabel, getClassSectionLabel } from "@/lib/academic";
import { PageHeader } from "@/components/shared/page-header";
import { requireRole } from "@/lib/require-role";
import { listCoursesForTeacher } from "@/lib/courses-service";

export default async function CoursesPage() {
  const user = await requireRole("teacher");
  const courses = await listCoursesForTeacher(user.id);

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader title="المواد" description="المواد الدراسية التي تُدرّسها هذا الفصل" size="md" />

      {courses.length === 0 ? (
        <p className="text-gray-500 text-sm">لا توجد مواد مسجلة بعد.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <div
              key={course.id}
              className="bg-white border shadow-sm rounded-lg p-5 transition-shadow hover:shadow-md flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-gray-900">{course.name}</h2>
                {course.code && <p className="text-gray-400 text-xs">{course.code}</p>}
                <div className="pt-2 space-y-1 text-sm text-gray-600">
                  <p><span className="font-medium text-gray-700">السنة:</span> {getAcademicYearLabel(course.academicYear)}</p>
                  {course.classSection && (
                    <p><span className="font-medium text-gray-700">الشعبة:</span> {getClassSectionLabel(course.classSection)}</p>
                  )}
                  <p><span className="font-medium text-gray-700">الفصل:</span> {getSemesterLabel(course.semester)}</p>
                  <p><span className="font-medium text-gray-700">عدد المحاضرات:</span> {course.lectureCount}</p>
                </div>
              </div>
              <Link
                href={`/teacher/dashboard/courses/${course.id}`}
                className="mt-4 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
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
