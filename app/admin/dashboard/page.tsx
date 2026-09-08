"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { PageHeader } from "@/components/shared/page-header";

type Counts = {
  students: number;
  teachers: number;
  supervisors: number;
  assistants: number;
};

const CARDS: { key: keyof Counts; title: string; subtitle: string; href: string }[] = [
  { key: "students", title: "عدد الطلاب", subtitle: "إجمالي الطلاب المسجلين", href: "/admin/dashboard/students" },
  { key: "teachers", title: "عدد الدكاترة", subtitle: "الكادر التدريسي", href: "/admin/dashboard/teachers" },
  { key: "supervisors", title: "عدد المشرفين", subtitle: "مشرفو السنوات الدراسية", href: "/admin/dashboard/supervisors" },
  { key: "assistants", title: "عدد المساعدين", subtitle: "مساعدو التدريس", href: "/admin/dashboard/assistants" },
];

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
      <PageHeader title="لوحة تحكم الإدارة" description="نظرة عامة على النظام وإدارته." />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {CARDS.map((c) => (
          <Link
            key={c.key}
            href={c.href}
            className="block rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Card className="shadow-sm hover:shadow-md transition-shadow h-full">
              <CardHeader><CardTitle className="text-lg">{c.title}</CardTitle></CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-blue-700">
                  {loading ? "…" : (counts?.[c.key] ?? 0)}
                </p>
                <p className="text-gray-500 text-sm mt-1">{c.subtitle}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Separator />

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-blue-900">روابط سريعة</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <a href="/admin/dashboard/students" className="block p-4 bg-white border rounded-lg shadow-sm hover:shadow-md transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <p className="font-semibold text-blue-900">إدارة الطلاب</p>
            <p className="text-sm text-gray-500 mt-1">إضافة وتعديل وتعطيل حسابات الطلاب</p>
          </a>
          <a href="/admin/dashboard/supervisors" className="block p-4 bg-white border rounded-lg shadow-sm hover:shadow-md transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <p className="font-semibold text-blue-900">إدارة المشرفين</p>
            <p className="text-sm text-gray-500 mt-1">إضافة وتعديل وحذف المشرفين</p>
          </a>
          <a href="/admin/dashboard/teachers" className="block p-4 bg-white border rounded-lg shadow-sm hover:shadow-md transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <p className="font-semibold text-blue-900">إدارة الدكاترة</p>
            <p className="text-sm text-gray-500 mt-1">إضافة وتعديل وحذف الدكاترة</p>
          </a>
          <a href="/admin/dashboard/assistants" className="block p-4 bg-white border rounded-lg shadow-sm hover:shadow-md transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <p className="font-semibold text-blue-900">إدارة المعيدين</p>
            <p className="text-sm text-gray-500 mt-1">إضافة وتعديل وحذف المعيدين</p>
          </a>
        </div>
      </div>
    </div>
  );
}
