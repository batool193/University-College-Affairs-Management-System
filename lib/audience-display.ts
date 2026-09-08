/**
 * Client-safe (no `db` import) formatting of an announcement's audience for
 * display. Mirrors lib/audience.ts's describeAudienceFilter but works off
 * the announcement's already-stored columns instead of an AudienceFilter,
 * so pages don't need to import the server-only resolver.
 */
import {
  getAcademicYearLabel,
  getClassSectionLabel,
  getSemesterLabel,
  getSpecializationLabel,
} from "@/lib/academic";

export interface AnnouncementAudienceFields {
  targetType: string;
  targetYear?: string | null;
  targetSection?: string | null;
  targetSemester?: string | null;
  targetSpecialization?: string | null;
  targetCourseName?: string | null;
}

export function describeAnnouncementAudience(a: AnnouncementAudienceFields): string {
  if (a.targetType === "all") return "جميع الطلاب";

  const parts: string[] = [];
  if (a.targetYear) parts.push(getAcademicYearLabel(a.targetYear));
  if (a.targetSpecialization) parts.push(getSpecializationLabel(a.targetSpecialization));
  if (a.targetSection) parts.push(`الشعبة ${getClassSectionLabel(a.targetSection)}`);
  if (a.targetSemester) parts.push(getSemesterLabel(a.targetSemester));

  if (a.targetType === "course") {
    const suffix = parts.length > 0 ? ` (${parts.join("، ")})` : "";
    return `طلاب مادة "${a.targetCourseName ?? "—"}"${suffix}`;
  }

  return parts.length > 0 ? `طلاب: ${parts.join("، ")}` : "جميع الطلاب (بلا قيود إضافية)";
}
