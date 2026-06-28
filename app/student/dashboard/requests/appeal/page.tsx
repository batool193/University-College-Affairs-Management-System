"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";

type AppealForm = {
  studentName: string;
  studentId: string;
  courseName: string;
  reason: string;
  currentYear: string;
  department?: string;
  semester: string;
};

export default function AppealPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors } } = useForm<AppealForm>();

  const onSubmit = async (data: AppealForm) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/student/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: "academic_request", type: "طلب اعتراض", fields: data }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "حدث خطأ");
      setSuccess(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ");
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="p-6 max-w-xl mx-auto text-right" dir="rtl">
        <div className="border rounded-lg shadow p-6 bg-white text-center space-y-4">
          <p className="text-green-600 text-2xl font-bold">✔ تم إرسال الطلب بنجاح</p>
          <p className="text-gray-600">سيتم مراجعة طلبك من قبل المشرف الأكاديمي.</p>
          <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700" onClick={() => router.push("/student/dashboard/requests")}>
            العودة إلى الطلبات
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-xl mx-auto" dir="rtl">
      <div className="border rounded-lg shadow p-6 bg-white">
        <h1 className="text-2xl font-bold text-blue-900 mb-4">طلب اعتراض</h1>
        <p className="text-gray-600 mb-6">يرجى تعبئة الحقول التالية لإرسال طلب اعتراض على علامة المادة التي تريدها.</p>
        {error && <p className="text-red-600 mb-4 text-sm">{error}</p>}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">اسم الطالب</label>
            <input {...register("studentName", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2" />
            {errors.studentName && <p className="text-red-600 text-sm">{errors.studentName.message}</p>}
          </div>
          <div>
            <label className="block mb-1 font-medium">الرقم الجامعي</label>
            <input {...register("studentId", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2" />
            {errors.studentId && <p className="text-red-600 text-sm">{errors.studentId.message}</p>}
          </div>
          <div>
            <label className="block mb-1 font-medium">اسم المادة</label>
            <input {...register("courseName", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2" />
            {errors.courseName && <p className="text-red-600 text-sm">{errors.courseName.message}</p>}
          </div>
          <div>
            <label className="block mb-1 font-medium">السنة الحالية</label>
            <input {...register("currentYear", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2" />
            {errors.currentYear && <p className="text-red-600 text-sm">{errors.currentYear.message}</p>}
          </div>
          <div>
            <label className="block mb-1 font-medium">القسم (اختياري)</label>
            <input {...register("department")} className="w-full border rounded px-3 py-2" />
          </div>
          <div>
            <label className="block mb-1 font-medium">الفصل الذي تم تقديم المادة فيه</label>
            <input {...register("semester", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2" />
            {errors.semester && <p className="text-red-600 text-sm">{errors.semester.message}</p>}
          </div>
          <div>
            <label className="block mb-1 font-medium">سبب الاعتراض</label>
            <textarea {...register("reason", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2 h-24 resize-none" />
            {errors.reason && <p className="text-red-600 text-sm">{errors.reason.message}</p>}
          </div>
          <button type="submit" disabled={submitting} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition disabled:opacity-50">
            {submitting ? "جاري الإرسال..." : "إرسال الطلب"}
          </button>
        </form>
      </div>
    </div>
  );
}
