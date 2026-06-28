import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import type { User } from "@/lib/auth";
import { db } from "@/lib/db";
import { course, availability, courseAssistant, scheduleEntry, user } from "@/lib/db/schema";
import { eq, inArray, and } from "drizzle-orm";
import { randomUUID } from "crypto";
import { DAY_ORDER } from "@/lib/constants";

type SlotKey = `${string}|${string}|${string}`;

function slotKey(day: string, start: string, end: string): SlotKey {
  return `${day}|${start}|${end}`;
}

function timesOverlap(
  startA: string, endA: string,
  startB: string, endB: string,
): boolean {
  return startA < endB && endA > startB;
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const save = url.searchParams.get("save") === "true";

  const body = await req.json() as {
    academicYear: string;
    semester: string;
    classSection: string;
    courseIds?: string[];
  };

  const { academicYear, semester, classSection } = body;
  if (!academicYear || !semester || !classSection) {
    return NextResponse.json({ error: "academicYear, semester, classSection مطلوبة" }, { status: 400 });
  }

  // Fetch courses for this section
  const allCourses = await db
    .select({ id: course.id, name: course.name, teacherId: course.teacherId })
    .from(course)
    .where(
      and(
        eq(course.academicYear, academicYear),
        eq(course.semester, semester),
        eq(course.classSection, classSection),
        eq(course.status, "active"),
      )
    );

  const targetCourseIds = body.courseIds?.length
    ? allCourses.filter((c) => body.courseIds!.includes(c.id))
    : allCourses;

  if (targetCourseIds.length === 0) {
    return NextResponse.json({ warning: "لا توجد مواد لهذا القسم", entries: [], unscheduled: [] });
  }

  // Collect unique teacher IDs
  const teacherIds = [...new Set(targetCourseIds.map((c) => c.teacherId))];

  // Fetch teacher availability
  const teacherAvailRows = await db
    .select()
    .from(availability)
    .where(inArray(availability.userId, teacherIds));

  const teacherAvailMap: Record<string, typeof teacherAvailRows> = {};
  for (const row of teacherAvailRows) {
    if (!teacherAvailMap[row.userId]) teacherAvailMap[row.userId] = [];
    teacherAvailMap[row.userId].push(row);
  }

  // Sort each teacher's slots by day then time
  for (const slots of Object.values(teacherAvailMap)) {
    slots.sort((a, b) => {
      const dd = (DAY_ORDER[a.dayOfWeek] ?? 9) - (DAY_ORDER[b.dayOfWeek] ?? 9);
      return dd !== 0 ? dd : a.startTime.localeCompare(b.startTime);
    });
  }

  // Fetch assistant assignments per course
  const courseIds = targetCourseIds.map((c) => c.id);
  const assistantLinks = courseIds.length > 0
    ? await db.select().from(courseAssistant).where(inArray(courseAssistant.courseId, courseIds))
    : [];

  const courseAssistantMap: Record<string, string[]> = {};
  for (const link of assistantLinks) {
    if (!courseAssistantMap[link.courseId]) courseAssistantMap[link.courseId] = [];
    courseAssistantMap[link.courseId].push(link.assistantId);
  }

  const assistantIds = [...new Set(assistantLinks.map((l) => l.assistantId))];
  const assistantAvailRows = assistantIds.length > 0
    ? await db.select().from(availability).where(inArray(availability.userId, assistantIds))
    : [];

  const assistantAvailMap: Record<string, typeof assistantAvailRows> = {};
  for (const row of assistantAvailRows) {
    if (!assistantAvailMap[row.userId]) assistantAvailMap[row.userId] = [];
    assistantAvailMap[row.userId].push(row);
  }

  // Track occupied slots per teacher/assistant: Set of slotKeys
  const teacherOccupied: Record<string, Set<SlotKey>> = {};
  const assistantOccupied: Record<string, Set<SlotKey>> = {};

  type ProposedEntry = {
    courseId: string;
    courseName: string;
    teacherId: string;
    assistantId: string | null;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
  };

  const entries: ProposedEntry[] = [];
  const unscheduled: { courseId: string; courseName: string; reason: string }[] = [];

  for (const c of targetCourseIds) {
    const teacherSlots = teacherAvailMap[c.teacherId] ?? [];

    if (teacherSlots.length === 0) {
      unscheduled.push({ courseId: c.id, courseName: c.name, reason: "لا توجد أوقات توفر للدكتور" });
      continue;
    }

    if (!teacherOccupied[c.teacherId]) teacherOccupied[c.teacherId] = new Set();
    const occupied = teacherOccupied[c.teacherId];

    // Find first slot not already used by this teacher (also check no day+time overlap)
    let assigned = false;
    for (const slot of teacherSlots) {
      // Check if any existing occupied slot on same day overlaps
      const hasConflict = [...occupied].some((key) => {
        const [kDay, kStart, kEnd] = key.split("|");
        return kDay === slot.dayOfWeek && timesOverlap(kStart, kEnd, slot.startTime, slot.endTime);
      });

      if (hasConflict) continue;

      // Found a free slot — try to assign an available assistant
      let assignedAssistantId: string | null = null;
      const possibleAssistants = courseAssistantMap[c.id] ?? [];
      for (const aId of possibleAssistants) {
        if (!assistantOccupied[aId]) assistantOccupied[aId] = new Set();
        const aOccupied = assistantOccupied[aId];
        const aSlots = assistantAvailMap[aId] ?? [];

        const aAvail = aSlots.some(
          (as) => as.dayOfWeek === slot.dayOfWeek &&
            as.startTime <= slot.startTime &&
            as.endTime >= slot.endTime,
        );
        if (!aAvail) continue;

        const aConflict = [...aOccupied].some((key) => {
          const [kDay, kStart, kEnd] = key.split("|");
          return kDay === slot.dayOfWeek && timesOverlap(kStart, kEnd, slot.startTime, slot.endTime);
        });
        if (aConflict) continue;

        assignedAssistantId = aId;
        aOccupied.add(slotKey(slot.dayOfWeek, slot.startTime, slot.endTime));
        break;
      }

      occupied.add(slotKey(slot.dayOfWeek, slot.startTime, slot.endTime));
      entries.push({
        courseId: c.id,
        courseName: c.name,
        teacherId: c.teacherId,
        assistantId: assignedAssistantId,
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
      assigned = true;
      break;
    }

    if (!assigned) {
      unscheduled.push({ courseId: c.id, courseName: c.name, reason: "جميع أوقات الدكتور مشغولة بمواد أخرى" });
    }
  }

  if (save && entries.length > 0) {
    const now = new Date();
    const rows = entries.map((e) => ({
      id: randomUUID(),
      academicYear,
      semester,
      classSection,
      dayOfWeek: e.dayOfWeek as "sunday" | "monday" | "tuesday" | "wednesday" | "thursday",
      startTime: e.startTime,
      endTime: e.endTime,
      courseId: e.courseId,
      teacherId: e.teacherId,
      assistantId: e.assistantId ?? null,
      room: null,
      createdAt: now,
    }));

    await db.insert(scheduleEntry).values(rows);
  }

  // Fetch names for all involved users
  const involvedIds = [
    ...new Set([
      ...entries.map((e) => e.teacherId),
      ...entries.map((e) => e.assistantId).filter(Boolean) as string[],
    ]),
  ];

  const nameMap: Record<string, string> = {};
  if (involvedIds.length > 0) {
    const rows = await db
      .select({ id: user.id, name: user.name })
      .from(user)
      .where(inArray(user.id, involvedIds));
    for (const r of rows) nameMap[r.id] = r.name;
  }

  const enrichedEntries = entries.map((e) => ({
    ...e,
    teacherName: nameMap[e.teacherId] ?? e.teacherId,
    assistantName: e.assistantId ? (nameMap[e.assistantId] ?? e.assistantId) : null,
  }));

  return NextResponse.json({
    entries: enrichedEntries,
    unscheduled,
    saved: save && entries.length > 0,
  });
}

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || (session.user as User).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const academicYear = url.searchParams.get("academicYear");
  const semester = url.searchParams.get("semester");
  const classSection = url.searchParams.get("classSection");

  // Return distinct filter options when no filters provided
  if (!academicYear && !semester && !classSection) {
    const all = await db
      .select({
        academicYear: course.academicYear,
        semester: course.semester,
        classSection: course.classSection,
      })
      .from(course)
      .where(eq(course.status, "active"));

    const years = [...new Set(all.map((r) => r.academicYear))].sort();
    const semesters = [...new Set(all.map((r) => r.semester))].sort();
    const sections = [...new Set(all.map((r) => r.classSection).filter(Boolean))].sort() as string[];

    return NextResponse.json({ years, semesters, sections });
  }

  if (!academicYear || !semester || !classSection) {
    return NextResponse.json({ courses: [] });
  }

  const courses = await db
    .select({ id: course.id, name: course.name, code: course.code, teacherId: course.teacherId })
    .from(course)
    .where(
      and(
        eq(course.academicYear, academicYear),
        eq(course.semester, semester),
        eq(course.classSection, classSection),
        eq(course.status, "active"),
      )
    );

  return NextResponse.json({ courses });
}
