"use client";

import { AdminUserManager, type AdminUserRow, type AdminUserDetail } from "@/components/admin/user-manager";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ACADEMIC_YEAR_OPTIONS,
  CLASS_SECTION_OPTIONS,
  SPECIALIZATION_OPTIONS,
  getAcademicYearLabel,
  getClassSectionLabel,
  getSpecializationLabel,
  requiresSpecialization,
} from "@/lib/academic";

function StudentFormFields({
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
      <Field label="اسم الطالب">
        <Input required value={state.name ?? ""} onChange={(e) => setField("name", e.target.value)} placeholder="أدخل اسم الطالب" />
      </Field>
      <Field label="البريد الإلكتروني">
        <Input required type="email" value={state.email ?? ""} onChange={(e) => setField("email", e.target.value)} placeholder="example@email.com" />
      </Field>
      {mode === "add" && (
        <Field label="كلمة المرور">
          <Input required type="password" value={state.password ?? ""} onChange={(e) => setField("password", e.target.value)} placeholder="••••••••" />
        </Field>
      )}
      <Field label="الرقم الجامعي">
        <Input required value={state.studentId ?? ""} onChange={(e) => setField("studentId", e.target.value)} placeholder="مثال: 20231234" />
      </Field>
      <Field label="السنة الدراسية">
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
      <Field label="الشعبة">
        <Select value={state.classSection ?? CLASS_SECTION_OPTIONS[0].value} onValueChange={(v) => setField("classSection", v)}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {CLASS_SECTION_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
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

export default function StudentsPage() {
  return (
    <AdminUserManager
      config={{
        role: "student",
        pageTitle: "إدارة الطلاب",
        pageDescription: "إضافة، تعديل، تعطيل أو حذف حسابات الطلاب وتصحيح بياناتهم الأكاديمية.",
        addButtonLabel: "إضافة طالب جديد",
        searchPlaceholder: "بحث بالاسم أو البريد أو الرقم الجامعي...",
        emptyMessage: "لا يوجد طلاب حالياً",
        filters: [
          { key: "academicYear", label: "السنة الدراسية", options: [...ACADEMIC_YEAR_OPTIONS] },
          { key: "specialization", label: "التخصص", options: [...SPECIALIZATION_OPTIONS] },
        ],
        columns: [
          { key: "name", header: "الاسم", render: (r) => r.name },
          { key: "email", header: "البريد الإلكتروني", render: (r) => r.email },
          { key: "studentId", header: "الرقم الجامعي", render: (r) => r.studentId ?? "—" },
          { key: "year", header: "السنة", render: (r) => getAcademicYearLabel(r.academicYear) || "—" },
          { key: "section", header: "الشعبة", render: (r) => getClassSectionLabel(r.classSection) || "—" },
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
            studentId: row?.studentId ?? "",
            academicYear: row?.academicYear ?? ACADEMIC_YEAR_OPTIONS[0].value,
            classSection: row?.classSection ?? CLASS_SECTION_OPTIONS[0].value,
            specialization: row?.specialization ?? "",
          }),
          render: (args) => <StudentFormFields {...args} />,
          buildPayload: (state) => ({
            name: state.name,
            email: state.email,
            password: state.password,
            studentId: state.studentId,
            academicYear: state.academicYear,
            classSection: state.classSection,
            specialization: state.specialization,
          }),
        },
        renderDetailExtra: (detail: AdminUserDetail) => (
          <>
            <p><span className="font-semibold">الرقم الجامعي:</span> {detail.studentId ?? "—"}</p>
            <p><span className="font-semibold">السنة الدراسية:</span> {getAcademicYearLabel(detail.academicYear) || "—"}</p>
            <p><span className="font-semibold">الشعبة:</span> {getClassSectionLabel(detail.classSection) || "—"}</p>
            <p><span className="font-semibold">التخصص:</span> {detail.specialization ? getSpecializationLabel(detail.specialization) : "—"}</p>
          </>
        ),
      }}
    />
  );
}
