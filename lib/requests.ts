/**
 * Canonical student-request model: one source of truth for which request
 * types exist, what each collects, and how they're labeled — shared by the
 * student submission form, the supervisor display component, and server
 * validation. Never hardcode a request-type string or field list anywhere
 * else.
 *
 * Identity fields (student name, student ID, academic year, section,
 * specialization) are deliberately NOT part of any type's field list —
 * those come from the authenticated database user and the request's own
 * columns, never from client input, so a student cannot spoof them.
 */

export type RequestCategory = "official_document" | "academic_request";

export type RequestFieldType = "text" | "textarea";

export interface RequestFieldConfig {
  key: string;
  label: string;
  type: RequestFieldType;
  required: boolean;
}

export interface RequestTypeConfig {
  id: string;
  label: string;
  category: RequestCategory;
  fields: RequestFieldConfig[];
}

export const REQUEST_TYPES = {
  "general-request": {
    id: "general-request",
    label: "طلب عام",
    category: "academic_request",
    fields: [
      { key: "fatherName", label: "اسم الأب", type: "text", required: true },
      { key: "department", label: "القسم (اختياري)", type: "text", required: false },
      { key: "description", label: "وصف الطلب", type: "textarea", required: true },
    ],
  },
  appeal: {
    id: "appeal",
    label: "طلب اعتراض",
    category: "academic_request",
    fields: [
      { key: "courseName", label: "اسم المادة", type: "text", required: true },
      { key: "courseType", label: "نوع المادة (اختياري)", type: "text", required: false },
      { key: "reason", label: "سبب الاعتراض", type: "textarea", required: true },
      { key: "semester", label: "الفصل الذي قُدمت فيه المادة (اختياري)", type: "text", required: false },
    ],
  },
  "remove-enrollment": {
    id: "remove-enrollment",
    label: "شطب قيد",
    category: "academic_request",
    fields: [
      { key: "fatherName", label: "اسم الأب", type: "text", required: true },
      { key: "department", label: "القسم (اختياري)", type: "text", required: false },
    ],
  },
  "stop-registration": {
    id: "stop-registration",
    label: "إيقاف تسجيل",
    category: "academic_request",
    fields: [
      { key: "fatherName", label: "اسم الأب", type: "text", required: true },
      { key: "department", label: "القسم (اختياري)", type: "text", required: false },
      { key: "currentSemester", label: "الفصل الحالي", type: "text", required: true },
      { key: "stopSemesters", label: "عدد الفصول المطلوب إيقافها", type: "text", required: true },
    ],
  },
  "attendance-document": {
    id: "attendance-document",
    label: "وثيقة الدوام",
    category: "official_document",
    fields: [
      { key: "fatherName", label: "اسم الأب", type: "text", required: true },
      { key: "department", label: "القسم (اختياري)", type: "text", required: false },
    ],
  },
  "uni-life": {
    id: "uni-life",
    label: "حياة جامعية",
    category: "official_document",
    fields: [
      { key: "fatherName", label: "اسم الأب", type: "text", required: true },
      { key: "department", label: "القسم (اختياري)", type: "text", required: false },
    ],
  },
  "upgrade-document": {
    id: "upgrade-document",
    label: "وثيقة ترفع الدرجات",
    category: "official_document",
    fields: [
      { key: "fatherName", label: "اسم الأب", type: "text", required: true },
      { key: "department", label: "القسم (اختياري)", type: "text", required: false },
    ],
  },
  "grad-not": {
    id: "grad-not",
    label: "إشعار تخرج",
    category: "official_document",
    fields: [{ key: "fatherName", label: "اسم الأب", type: "text", required: true }],
  },
  "grad-certifi": {
    id: "grad-certifi",
    label: "مصدقة تخرج",
    category: "official_document",
    fields: [
      { key: "fatherName", label: "اسم الأب", type: "text", required: true },
      { key: "graduationYear", label: "سنة التخرج", type: "text", required: true },
    ],
  },
} as const satisfies Record<string, RequestTypeConfig>;

export type RequestTypeId = keyof typeof REQUEST_TYPES;

export function isRequestType(value: string | null | undefined): value is RequestTypeId {
  return !!value && Object.prototype.hasOwnProperty.call(REQUEST_TYPES, value);
}

export function getRequestTypeConfig(type: string | null | undefined): RequestTypeConfig | null {
  return isRequestType(type) ? REQUEST_TYPES[type] : null;
}

export function getRequestTypeLabel(type: string | null | undefined): string {
  return getRequestTypeConfig(type)?.label ?? type ?? "";
}

export const REQUEST_TYPE_OPTIONS = Object.values(REQUEST_TYPES).map((t) => ({
  value: t.id,
  label: t.label,
  category: t.category,
}));

export const REQUEST_STATUSES = ["new", "in_progress", "approved", "rejected"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_STATUS_LABELS_AR: Record<RequestStatus, string> = {
  new: "جديد",
  in_progress: "قيد المراجعة",
  approved: "مقبول",
  rejected: "مرفوض",
};

export function isRequestStatus(value: string | null | undefined): value is RequestStatus {
  return !!value && (REQUEST_STATUSES as readonly string[]).includes(value);
}

export function getRequestStatusLabel(status: string | null | undefined): string {
  return isRequestStatus(status) ? REQUEST_STATUS_LABELS_AR[status] : status ?? "";
}

export const REQUEST_CATEGORY_LABELS_AR: Record<RequestCategory, string> = {
  official_document: "وثيقة رسمية",
  academic_request: "طلب أكاديمي",
};
