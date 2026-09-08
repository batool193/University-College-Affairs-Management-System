"use client";

import { AdminUserManager, type AdminUserRow, type AdminUserDetail } from "@/components/admin/user-manager";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ACADEMIC_YEAR_OPTIONS,
  SPECIALIZATION_OPTIONS,
  getAcademicYearLabel,
  getSpecializationLabel,
  requiresSpecialization,
} from "@/lib/academic";

function SupervisorFormFields({
  state,
  setField,
  mode,
}: {
  state: Record<string, string>;
  setField: (key: string, value: string) => void;
  mode: "add" | "edit";
}) {
  const needsSpecialization = requiresSpecialization(state.academicYear);

  return (
    <>
      <Field label="اسم المشرف">
        <Input required value={state.name ?? ""} onChange={(e) => setField("name", e.target.value)} placeholder="أدخل اسم المشرف" />
      </Field>
      <Field label="البريد الإلكتروني">
        <Input required type="email" value={state.email ?? ""} onChange={(e) => setField("email", e.target.value)} placeholder="example@email.com" />
      </Field>
      {mode === "add" && (
        <Field label="كلمة المرور">
          <Input required type="password" value={state.password ?? ""} onChange={(e) => setField("password", e.target.value)} placeholder="••••••••" />
        </Field>
      )}
      <Field label="السنة الدراسية (نطاق الإشراف)">
        <Select
          value={state.academicYear ?? ACADEMIC_YEAR_OPTIONS[0].value}
          onValueChange={(v) => { setField("academicYear", v); setField("specialization", ""); }}
        >
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {ACADEMIC_YEAR_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
      {needsSpecialization && (
        <Field label="التخصص">
          <Select value={state.specialization ?? ""} onValueChange={(v) => setField("specialization", v)}>
            <SelectTrigger className="w-full"><SelectValue placeholder="اختر التخصص" /></SelectTrigger>
            <SelectContent>
              {SPECIALIZATION_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
      )}
      <p className="text-xs text-gray-500">
        يوجد مشرف نشط واحد فقط لكل سنة دراسية (وتخصص عند الاقتضاء). تغيير هذا النطاق يؤثر فقط على الطلبات الجديدة القادمة، ولا يغيّر الطلبات السابقة.
      </p>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium">{label}</label>
      {children}
    </div>
  );
}

export default function SupervisorsPage() {
  return (
    <AdminUserManager
      config={{
        role: "supervisor",
        pageTitle: "إدارة المشرفين",
        pageDescription: "إضافة، حذف، وتعديل بيانات المشرفين. كل مشرف مسؤول عن سنة دراسية (وتخصص عند الاقتضاء) واحدة فقط.",
        addButtonLabel: "إضافة مشرف جديد",
        searchPlaceholder: "بحث بالاسم أو البريد الإلكتروني...",
        emptyMessage: "لا يوجد مشرفون حالياً",
        filters: [
          { key: "academicYear", label: "السنة الدراسية", options: [...ACADEMIC_YEAR_OPTIONS] },
          { key: "specialization", label: "التخصص", options: [...SPECIALIZATION_OPTIONS] },
        ],
        columns: [
          { key: "name", header: "الاسم", render: (r) => r.name },
          { key: "email", header: "البريد الإلكتروني", render: (r) => r.email },
          { key: "year", header: "السنة", render: (r) => getAcademicYearLabel(r.academicYear) || "—" },
          { key: "specialization", header: "التخصص", render: (r) => (r.specialization ? getSpecializationLabel(r.specialization) : "—") },
          {
            key: "status",
            header: "الحالة",
            render: (r: AdminUserRow) =>
              r.isActive ? (
                <Badge className="bg-green-600 hover:bg-green-700">نشط</Badge>
              ) : (
                <Badge className="bg-gray-400 hover:bg-gray-500">غير نشط</Badge>
              ),
          },
        ],
        form: {
          initialState: (row) => ({
            name: row?.name ?? "",
            email: row?.email ?? "",
            password: "",
            academicYear: row?.academicYear ?? ACADEMIC_YEAR_OPTIONS[0].value,
            specialization: row?.specialization ?? "",
          }),
          render: (args) => <SupervisorFormFields {...args} />,
          buildPayload: (state) => ({
            name: state.name,
            email: state.email,
            password: state.password,
            academicYear: state.academicYear,
            specialization: state.specialization,
          }),
        },
        renderDetailExtra: (detail: AdminUserDetail) => (
          <>
            <p><span className="font-semibold">نطاق الإشراف:</span> {getAcademicYearLabel(detail.academicYear) || "—"}
              {detail.specialization ? ` — ${getSpecializationLabel(detail.specialization)}` : ""}
            </p>
          </>
        ),
      }}
    />
  );
}
