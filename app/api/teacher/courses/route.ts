import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { course } from "@/lib/db/schema";
import { randomUUID } from "crypto";
import {
  isAcademicYear,
  isSemester,
  isClassSection,
  isSpecialization,
  requiresSpecialization,
} from "@/lib/academic";
import { listCoursesForTeacher } from "@/lib/courses-service";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const courses = await listCoursesForTeacher(u.id);
  return NextResponse.json({ courses });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "teacher") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const u = session.user as User;

  const { name, code, academicYear, classSection, semester, specialization } = await req.json();
  if (!name || !isAcademicYear(academicYear) || !isSemester(semester)) {
    return NextResponse.json({ error: "الحقول المطلوبة مفقودة أو غير صالحة" }, { status: 400 });
  }
  if (classSection && !isClassSection(classSection)) {
    return NextResponse.json({ error: "الشعبة غير صالحة" }, { status: 400 });
  }
  if (requiresSpecialization(academicYear) && !isSpecialization(specialization)) {
    return NextResponse.json({ error: "التخصص مطلوب لهذه السنة الدراسية" }, { status: 400 });
  }
  if (specialization && !isSpecialization(specialization)) {
    return NextResponse.json({ error: "التخصص غير صالح" }, { status: 400 });
  }

  const now = new Date();
  const id = randomUUID();
  await db.insert(course).values({
    id,
    name,
    code: code || null,
    academicYear,
    classSection: classSection || null,
    specialization: specialization || null,
    semester,
    teacherId: u.id,
    status: "active",
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ ok: true, id });
}

