"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

type Counts = {
  students: number;
  teachers: number;
  supervisors: number;
  assistants: number;
};

export default function AdminDashboardPage() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then((r) => r.json())
      .then((d) => setCounts(d.counts ?? null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div dir="rtl" className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-blue-900">لوحة تحكم الإدارة</h1>
        <p className="text-gray-600 mt-1">نظرة عامة على النظام وإدارته.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-sm">
          <CardHeader><CardTitle className="text-lg">عدد الطلاب</CardTitle></CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-blue-700">
              {loading ? "…" : (counts?.students ?? 0)}
            </p>
            <p className="text-gray-500 text-sm mt-1">إجمالي الطلاب المسجلين</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader><CardTitle className="text-lg">عدد الدكاترة</CardTitle></CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-blue-700">
              {loading ? "…" : (counts?.teachers ?? 0)}
            </p>
            <p className="text-gray-500 text-sm mt-1">الكادر التدريسي</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader><CardTitle className="text-lg">عدد المشرفين</CardTitle></CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-blue-700">
              {loading ? "…" : (counts?.supervisors ?? 0)}
            </p>
            <p className="text-gray-500 text-sm mt-1">مشرفو السنوات الدراسية</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader><CardTitle className="text-lg">عدد المساعدين</CardTitle></CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-blue-700">
              {loading ? "…" : (counts?.assistants ?? 0)}
            </p>
            <p className="text-gray-500 text-sm mt-1">مساعدو التدريس</p>
          </CardContent>
        </Card>
      </div>

      <Separator />

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-blue-900">روابط سريعة</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <a href="/admin/dashboard/supervisors" className="block p-4 bg-white border rounded-lg shadow-sm hover:shadow-md transition">
            <p className="font-semibold text-blue-900">إدارة المشرفين</p>
            <p className="text-sm text-gray-500 mt-1">إضافة وتعديل وحذف المشرفين</p>
          </a>
          <a href="/admin/dashboard/teachers" className="block p-4 bg-white border rounded-lg shadow-sm hover:shadow-md transition">
            <p className="font-semibold text-blue-900">إدارة الدكاترة</p>
            <p className="text-sm text-gray-500 mt-1">إضافة وتعديل وحذف الدكاترة</p>
          </a>
        </div>
      </div>
    </div>
  );
}
