"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";

type StopRegistrationForm = {
  studentName: string;
  fatherName: string;
  studentId: string;
  currentYear: string;
  department?: string;
  currentSemester: string;
  stopSemesters: string;
};

export default function StopRegistrationPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors } } = useForm<StopRegistrationForm>();

  const onSubmit = async (data: StopRegistrationForm) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/student/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: "academic_request", type: "إيقاف تسجيل", fields: data }),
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
        <h1 className="text-2xl font-bold text-blue-900 mb-4">طلب إيقاف تسجيل</h1>
        <p className="text-gray-600 mb-6">يرجى تعبئة الحقول التالية لإرسال طلب إيقاف التسجيل.</p>
        {error && <p className="text-red-600 mb-4 text-sm">{error}</p>}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">اسم الطالب</label>
            <input {...register("studentName", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2" />
            {errors.studentName && <p className="text-red-600 text-sm">{errors.studentName.message}</p>}
          </div>
          <div>
            <label className="block mb-1 font-medium">اسم الأب</label>
            <input {...register("fatherName", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2" />
            {errors.fatherName && <p className="text-red-600 text-sm">{errors.fatherName.message}</p>}
          </div>
          <div>
            <label className="block mb-1 font-medium">الرقم الجامعي</label>
            <input {...register("studentId", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2" />
            {errors.studentId && <p className="text-red-600 text-sm">{errors.studentId.message}</p>}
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
            <label className="block mb-1 font-medium">الفصل الحالي</label>
            <input {...register("currentSemester", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2" />
            {errors.currentSemester && <p className="text-red-600 text-sm">{errors.currentSemester.message}</p>}
          </div>
          <div>
            <label className="block mb-1 font-medium">عدد الفصول المطلوب إيقافها</label>
            <input {...register("stopSemesters", { required: "هذا الحقل مطلوب" })} className="w-full border rounded px-3 py-2" placeholder="مثال: 1 أو 2" />
            {errors.stopSemesters && <p className="text-red-600 text-sm">{errors.stopSemesters.message}</p>}
          </div>
          <button type="submit" disabled={submitting} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition disabled:opacity-50">
            {submitting ? "جاري الإرسال..." : "إرسال الطلب"}
          </button>
        </form>
      </div>
    </div>
  );
}
