"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export default function GradesPage() {
  return (
    <div className="space-y-6 text-right" dir="rtl">
      <h1 className="text-3xl font-bold text-blue-900">علامات الطالب</h1>

      <Card className="shadow bg-white">
        <CardHeader>
          <CardTitle className="text-blue-900 text-xl">العلامات الفصلية</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600 text-base leading-relaxed">
            ستكون العلامات متاحة هنا بعد إدخالها من قِبل الدكتور المسؤول عن المادة.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
