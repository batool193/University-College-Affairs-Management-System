import { db } from "@/lib/db";
import { course, user as userTable, lecture } from "@/lib/db/schema";
import { eq, inArray, sql } from "drizzle-orm";
import { getMatchingCourseIdsForStudent } from "@/lib/audience";

export interface TeacherCourseItem {
  id: string;
  name: string;
  code: string | null;
  academicYear: string;
  classSection: string | null;
  specialization: string | null;
  semester: string;
  status: string;
  lectureCount: number;
}

/** Shared by the teacher courses page (Server Component) and /api/teacher/courses. */
export async function listCoursesForTeacher(teacherId: string): Promise<TeacherCourseItem[]> {
  const courses = await db
    .select({
      id: course.id,
      name: course.name,
      code: course.code,
      academicYear: course.academicYear,
      classSection: course.classSection,
      specialization: course.specialization,
      semester: course.semester,
      status: course.status,
    })
    .from(course)
    .where(eq(course.teacherId, teacherId));

  if (courses.length === 0) return [];

  const courseIds = courses.map((c) => c.id);
  const lectureCounts = await db
    .select({ courseId: lecture.courseId, count: sql<number>`count(*)` })
    .from(lecture)
    .where(inArray(lecture.courseId, courseIds))
    .groupBy(lecture.courseId);

  const countMap: Record<string, number> = {};
  for (const lc of lectureCounts) countMap[lc.courseId] = Number(lc.count);

  return courses.map((c) => ({ ...c, lectureCount: countMap[c.id] ?? 0 }));
}

export interface StudentCourseItem {
  id: string;
  name: string;
  code: string | null;
  teacherName: string | null;
  lectureCount: number;
}

/**
 * Shared by the student courses page (Server Component) and
 * /api/student/courses (still used by any client-side consumer) so the
 * query logic exists in exactly one place.
 */
export async function listCoursesForStudent(student: {
  academicYear: string | null | undefined;
  classSection: string | null | undefined;
  specialization: string | null | undefined;
}): Promise<StudentCourseItem[]> {
  const courseIds = await getMatchingCourseIdsForStudent(student);
  if (courseIds.length === 0) return [];

  const [courses, lectureCounts] = await Promise.all([
    db
      .select({
        id: course.id,
        name: course.name,
        code: course.code,
        teacherName: userTable.name,
      })
      .from(course)
      .leftJoin(userTable, eq(course.teacherId, userTable.id))
      .where(inArray(course.id, courseIds)),
    db
      .select({ courseId: lecture.courseId, count: sql<number>`count(*)` })
      .from(lecture)
      .where(inArray(lecture.courseId, courseIds))
      .groupBy(lecture.courseId),
  ]);

  const countMap: Record<string, number> = {};
  for (const row of lectureCounts) countMap[row.courseId] = Number(row.count);

  return courses.map((c) => ({ ...c, lectureCount: countMap[c.id] ?? 0 }));
}
