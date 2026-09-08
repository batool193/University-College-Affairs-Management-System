// ─── Student ID (الرقم الجامعي) ────────────────────────────────────────────────
// Digits only, no letters/spaces, minimum 3 digits, maximum 5 digits.
// Enforced both on the client (app/auth/student/register/step1/page.tsx, for
// fast feedback) and on the server (app/api/auth/student/register/route.ts,
// source of truth) — see lib/validation.ts in project1 for the original rule.

export const STUDENT_ID_MIN_LENGTH = 3;
export const STUDENT_ID_MAX_LENGTH = 5;
export const STUDENT_ID_REGEX = /^[0-9]{3,5}$/;

export const STUDENT_ID_ERROR_AR =
  "الرقم الجامعي غير صحيح: يجب أن يتكون من أرقام فقط بدون حروف أو مسافات، بحد أدنى 3 أرقام وحد أقصى 5 أرقام.";

// IMPORTANT: the regex is tested against the RAW value, not a trimmed copy.
// " 123 " must be rejected outright — trimming first would silently accept
// values containing whitespace, which the spec explicitly forbids.
export function isValidStudentId(value: string): boolean {
  return STUDENT_ID_REGEX.test(value);
}

/** Returns an Arabic error message, or null when the value is valid. */
export function validateStudentId(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return "الرقم الجامعي مطلوب";
  if (value.trim() === "") return STUDENT_ID_ERROR_AR;
  if (!STUDENT_ID_REGEX.test(value)) return STUDENT_ID_ERROR_AR;
  return null;
}
