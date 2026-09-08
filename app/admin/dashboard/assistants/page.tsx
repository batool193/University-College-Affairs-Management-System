"use client";

import { AdminUserManager, type AdminUserRow, type AdminUserDetail } from "@/components/admin/user-manager";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

function AssistantFormFields({
  state,
  setField,
  mode,
}: {
  state: Record<string, string>;
  setField: (key: string, value: string) => void;
  mode: "add" | "edit";
}) {
  return (
    <>
      <Field label="اسم المعيد">
        <Input required value={state.name ?? ""} onChange={(e) => setField("name", e.target.value)} placeholder="أدخل اسم المعيد" />
      </Field>
      <Field label="البريد الإلكتروني">
        <Input required type="email" value={state.email ?? ""} onChange={(e) => setField("email", e.target.value)} placeholder="example@email.com" />
      </Field>
      {mode === "add" && (
        <Field label="كلمة المرور">
          <Input required type="password" value={state.password ?? ""} onChange={(e) => setField("password", e.target.value)} placeholder="••••••••" />
        </Field>
      )}
      <Field label="القسم (اختياري)">
        <Input value={state.department ?? ""} onChange={(e) => setField("department", e.target.value)} placeholder="مثال: قسم البرمجة" />
      </Field>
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

export default function AssistantsPage() {
  return (
    <AdminUserManager
      config={{
        role: "assistant",
        pageTitle: "إدارة المعيدين",
        pageDescription: "إضافة، حذف، وتعديل بيانات المعيدين.",
        addButtonLabel: "إضافة معيد جديد",
        searchPlaceholder: "بحث بالاسم أو البريد الإلكتروني...",
        emptyMessage: "لا يوجد معيدون حالياً",
        columns: [
          { key: "name", header: "الاسم", render: (r) => r.name },
          { key: "email", header: "البريد الإلكتروني", render: (r) => r.email },
          { key: "department", header: "القسم", render: (r) => r.department ?? "—" },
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
            department: row?.department ?? "",
          }),
          render: (args) => <AssistantFormFields {...args} />,
          buildPayload: (state) => ({
            name: state.name,
            email: state.email,
            password: state.password,
            department: state.department || null,
          }),
        },
        renderDetailExtra: (detail: AdminUserDetail) => (
          <>
            <p><span className="font-semibold">القسم:</span> {detail.department ?? "—"}</p>
            <div>
              <span className="font-semibold">المواد المسندة إليه:</span>
              {detail.courses.length === 0 ? (
                <p className="text-gray-500 mt-1">لم يتم إسناد أي مادة حالياً</p>
              ) : (
                <ul className="list-disc pr-5 mt-1 space-y-0.5">
                  {detail.courses.map((c) => (
                    <li key={c.id}>{c.name}{c.code ? ` (${c.code})` : ""}</li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ),
      }}
    />
  );
}
