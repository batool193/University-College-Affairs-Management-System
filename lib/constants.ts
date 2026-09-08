import type { Semester } from "@/lib/academic";

export const CURRENT_SEMESTER: Semester = "1";

export const DAYS_OF_WEEK = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export const DAY_LABELS_AR: Record<string, string> = {
  sunday:    "الأحد",
  monday:    "الاثنين",
  tuesday:   "الثلاثاء",
  wednesday: "الأربعاء",
  thursday:  "الخميس",
  friday:    "الجمعة",
  saturday:  "السبت",
};

export const DAY_ORDER: Record<string, number> = {
  sunday:    0,
  monday:    1,
  tuesday:   2,
  wednesday: 3,
  thursday:  4,
  friday:    5,
  saturday:  6,
};

const AR_TO_EN: Record<string, string> = {
  "الأحد":    "sunday",
  "الاثنين":  "monday",
  "الإثنين":  "monday",
  "الثلاثاء": "tuesday",
  "الأربعاء": "wednesday",
  "الخميس":  "thursday",
  "الجمعة":  "friday",
  "السبت":   "saturday",
};

export function normalizeDayOfWeek(value: string): string {
  if (AR_TO_EN[value]) return AR_TO_EN[value];
  if ((DAYS_OF_WEEK as readonly string[]).includes(value)) return value;
  return value.toLowerCase();
}

export function getArabicDayLabel(value: string): string {
  const slug = normalizeDayOfWeek(value);
  return DAY_LABELS_AR[slug] ?? value;
}
