import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { requireRole } from "@/lib/require-role";
import { listCoursesForStudent } from "@/lib/courses-service";

// Read-only, no client interactivity beyond plain navigation links — a pure
// Server Component renders the final HTML directly, with no client bundle,
// no hydration wait, and no post-hydration fetch/second-render round trip.
export default async function CoursesPage() {
  const user = await requireRole("student");
  const courses = await listCoursesForStudent({
    academicYear: user.academicYear,
    classSection: user.classSection,
    specialization: user.specialization,
  });

  return (
    <div dir="rtl" className="space-y-6 text-right">
      <PageHeader title="المواد" description="مواد الفصل الدراسي الحالي" />

      {courses.length === 0 ? (
        <p className="text-gray-500">لا توجد مواد مسجلة للفصل الحالي</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <Card key={course.id} className="shadow bg-white transition-shadow hover:shadow-lg flex flex-col">
              <CardHeader>
                <CardTitle className="text-xl text-blue-700">{course.name}</CardTitle>
                {course.code && <p className="text-gray-400 text-xs">{course.code}</p>}
              </CardHeader>
              <CardContent className="space-y-2 text-gray-700 flex flex-col flex-1">
                <p><span className="font-medium">الدكتور:</span> {course.teacherName ?? "—"}</p>
                <p><span className="font-medium">عدد المحاضرات:</span> {course.lectureCount}</p>
                <Link href={`/student/dashboard/courses/${course.id}`} className="mt-auto pt-3">
                  <Button className="bg-blue-600 text-white hover:bg-blue-700 w-full">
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
