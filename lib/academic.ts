/**
 * Canonical academic scope model.
 *
 * academicYear, semester, classSection, and specialization are kept as
 * separate concepts — never combine them into a single field. Only the
 * stable values below are ever written to the database; Arabic labels are
 * derived for display and must never be stored as identifiers.
 */

export const ACADEMIC_YEARS = ["1", "2", "3", "4", "5"] as const;
export type AcademicYear = (typeof ACADEMIC_YEARS)[number];

export const ACADEMIC_YEAR_LABELS_AR: Record<AcademicYear, string> = {
  "1": "السنة الأولى",
  "2": "السنة الثانية",
  "3": "السنة الثالثة",
  "4": "السنة الرابعة",
  "5": "السنة الخامسة",
};

export const SEMESTERS = ["1", "2"] as const;
export type Semester = (typeof SEMESTERS)[number];

export const SEMESTER_LABELS_AR: Record<Semester, string> = {
  "1": "الفصل الأول",
  "2": "الفصل الثاني",
};

export const CLASS_SECTIONS = ["A", "B", "C"] as const;
export type ClassSection = (typeof CLASS_SECTIONS)[number];

export const CLASS_SECTION_LABELS_AR: Record<ClassSection, string> = {
  A: "الشعبة A",
  B: "الشعبة B",
  C: "الشعبة C",
};

export const SPECIALIZATIONS = ["software", "networks"] as const;
export type Specialization = (typeof SPECIALIZATIONS)[number];

export const SPECIALIZATION_LABELS_AR: Record<Specialization, string> = {
  software: "هندسة البرمجيات",
  networks: "هندسة الشبكات",
};

/**
 * Academic years for which a specialization must be selected.
 * Years 1–2 are shared/general; specialization tracks begin at year 3.
 * Single source of truth — never re-derive this rule in forms.
 */
const SPECIALIZATION_REQUIRED_YEARS: ReadonlySet<AcademicYear> = new Set([
  "3",
  "4",
  "5",
]);

export function requiresSpecialization(year: string | null | undefined): boolean {
  const normalized = normalizeAcademicYear(year);
  return normalized !== null && SPECIALIZATION_REQUIRED_YEARS.has(normalized);
}

export function isAcademicYear(value: string | null | undefined): value is AcademicYear {
  return !!value && (ACADEMIC_YEARS as readonly string[]).includes(value);
}

export function isSemester(value: string | null | undefined): value is Semester {
  return !!value && (SEMESTERS as readonly string[]).includes(value);
}

export function isClassSection(value: string | null | undefined): value is ClassSection {
  return !!value && (CLASS_SECTIONS as readonly string[]).includes(value);
}

export function isSpecialization(value: string | null | undefined): value is Specialization {
  return !!value && (SPECIALIZATIONS as readonly string[]).includes(value);
}

const AR_YEAR_LABEL_TO_VALUE: Record<string, AcademicYear> = Object.fromEntries(
  (Object.entries(ACADEMIC_YEAR_LABELS_AR) as [AcademicYear, string][]).map(
    ([value, label]) => [label, value]
  )
);

const AR_SPECIALIZATION_LABEL_TO_VALUE: Record<string, Specialization> = Object.fromEntries(
  (Object.entries(SPECIALIZATION_LABELS_AR) as [Specialization, string][]).map(
    ([value, label]) => [label, value]
  )
);

/**
 * Converts legacy representations (Arabic labels, already-canonical values)
 * into the canonical numeric-string academic year. Returns null when the
 * value cannot be safely normalized — callers must not guess in that case.
 */
export function normalizeAcademicYear(value: string | null | undefined): AcademicYear | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (isAcademicYear(trimmed)) return trimmed;
  if (AR_YEAR_LABEL_TO_VALUE[trimmed]) return AR_YEAR_LABEL_TO_VALUE[trimmed];
  return null;
}

export function normalizeSpecialization(value: string | null | undefined): Specialization | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (isSpecialization(trimmed)) return trimmed;
  if (AR_SPECIALIZATION_LABEL_TO_VALUE[trimmed]) return AR_SPECIALIZATION_LABEL_TO_VALUE[trimmed];
  return null;
}

export function getAcademicYearLabel(value: string | null | undefined): string {
  const normalized = normalizeAcademicYear(value);
  if (normalized) return ACADEMIC_YEAR_LABELS_AR[normalized];
  return value ?? "";
}

export function getSemesterLabel(value: string | null | undefined): string {
  if (isSemester(value)) return SEMESTER_LABELS_AR[value];
  return value ?? "";
}

export function getClassSectionLabel(value: string | null | undefined): string {
  if (isClassSection(value)) return CLASS_SECTION_LABELS_AR[value];
  return value ?? "";
}

export function getSpecializationLabel(value: string | null | undefined): string {
  const normalized = normalizeSpecialization(value);
  if (normalized) return SPECIALIZATION_LABELS_AR[normalized];
  return value ?? "";
}

// Announcement audience validation/normalization now lives in lib/audience.ts
// (it needs to model combinations of these dimensions, not just one at a
// time — see that file for the full resolver).

export const ACADEMIC_YEAR_OPTIONS = ACADEMIC_YEARS.map((value) => ({
  value,
  label: ACADEMIC_YEAR_LABELS_AR[value],
}));

export const SEMESTER_OPTIONS = SEMESTERS.map((value) => ({
  value,
  label: SEMESTER_LABELS_AR[value],
}));

export const CLASS_SECTION_OPTIONS = CLASS_SECTIONS.map((value) => ({
  value,
  label: CLASS_SECTION_LABELS_AR[value],
}));

export const SPECIALIZATION_OPTIONS = SPECIALIZATIONS.map((value) => ({
  value,
  label: SPECIALIZATION_LABELS_AR[value],
}));
