"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getRequestTypeConfig } from "@/lib/requests";
import { toast } from "@/hooks/use-toast";

export default function DynamicRequestFormPage() {
  const params = useParams<{ type: string }>();
  const router = useRouter();
  const config = getRequestTypeConfig(params.type);

  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!config) {
    return (
      <div className="p-6 max-w-xl mx-auto text-center" dir="rtl">
        <p className="text-red-600">نوع الطلب غير معروف.</p>
        <Link href="/student/dashboard/requests" className="text-blue-700 font-semibold">
          العودة إلى الطلبات
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/student/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: config!.id, fields: values }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "حدث خطأ أثناء إرسال الطلب");
        setSubmitting(false);
        return;
      }
      toast({ title: "تم إرسال الطلب بنجاح", variant: "success" });
      router.push("/student/dashboard/requests");
    } catch {
      setError("حدث خطأ أثناء إرسال الطلب");
      setSubmitting(false);
    }
  }

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-blue-900 mb-4">{config.label}</h1>
        <p className="text-gray-600 mb-6">يرجى تعبئة الحقول التالية لتقديم الطلب.</p>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {config.fields.map((field) => (
            <div key={field.key}>
              <label className="block mb-1 font-medium">
                {field.label}
                {field.required && " *"}
              </label>
              {field.type === "textarea" ? (
                <textarea
                  required={field.required}
                  value={values[field.key] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                  className="w-full border rounded px-3 py-2 h-28 resize-none"
                />
              ) : (
                <input
                  type="text"
                  required={field.required}
                  value={values[field.key] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                  className="w-full border rounded px-3 py-2"
                />
              )}
            </div>
          ))}

          <button
            type="submit"
            disabled={submitting}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition w-full disabled:opacity-50"
          >
            {submitting ? "جاري الإرسال..." : "إرسال الطلب"}
          </button>
        </form>

        <p className="mt-4 text-center">
          <Link href="/student/dashboard/requests" className="text-blue-700 font-semibold">
            → العودة إلى الطلبات
          </Link>
        </p>
      </div>
    </div>
  );
}
