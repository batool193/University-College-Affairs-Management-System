export type UserRole =
  | "student"
  | "teacher"
  | "supervisor"
  | "admin"
  | "assistant";

export interface RoleConfig {
  label: string;
  badgeClass: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  avatarFallback: string;
  dashboardPath: string;
}

export const roleConfig: Record<UserRole, RoleConfig> = {
  student: {
    label: "طالب",
    badgeClass: "bg-blue-100 text-blue-800 border border-blue-200",
    bgClass: "bg-blue-50",
    textClass: "text-blue-800",
    borderClass: "border-blue-200",
    avatarFallback: "ST",
    dashboardPath: "/student/dashboard",
  },
  teacher: {
    label: "دكتور",
    badgeClass: "bg-green-100 text-green-800 border border-green-200",
    bgClass: "bg-green-50",
    textClass: "text-green-800",
    borderClass: "border-green-200",
    avatarFallback: "DR",
    dashboardPath: "/teacher/dashboard",
  },
  supervisor: {
    label: "مشرف",
    badgeClass: "bg-purple-100 text-purple-800 border border-purple-200",
    bgClass: "bg-purple-50",
    textClass: "text-purple-800",
    borderClass: "border-purple-200",
    avatarFallback: "SV",
    dashboardPath: "/supervisor/dashboard",
  },
  admin: {
    label: "مدير",
    badgeClass: "bg-red-100 text-red-800 border border-red-200",
    bgClass: "bg-red-50",
    textClass: "text-red-800",
    borderClass: "border-red-200",
    avatarFallback: "AD",
    dashboardPath: "/admin/dashboard",
  },
  assistant: {
    label: "معيد",
    badgeClass: "bg-teal-100 text-teal-800 border border-teal-200",
    bgClass: "bg-teal-50",
    textClass: "text-teal-800",
    borderClass: "border-teal-200",
    avatarFallback: "TA",
    dashboardPath: "/assistant/dashboard",
  },
};

export function getRoleConfig(role: string): RoleConfig {
  return roleConfig[role as UserRole] ?? roleConfig.student;
}

export const ROLE_DASHBOARD_MAP: Record<UserRole, string> = {
  student: "/student/dashboard",
  teacher: "/teacher/dashboard",
  supervisor: "/supervisor/dashboard",
  admin: "/admin/dashboard",
  assistant: "/assistant/dashboard",
};

export const PROTECTED_ROLE_ROUTES: Array<{ path: string; roles: UserRole[] }> =
  [
    { path: "/student", roles: ["student"] },
    { path: "/teacher", roles: ["teacher"] },
    { path: "/supervisor", roles: ["supervisor"] },
    { path: "/admin", roles: ["admin"] },
    { path: "/assistant", roles: ["assistant"] },
  ];
