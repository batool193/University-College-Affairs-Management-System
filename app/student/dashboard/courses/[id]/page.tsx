"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type Lecture = { id: string; title: string; description: string | null; fileUrl: string | null };
type Material = { id: string; title: string; fileUrl: string };
type Reference = { id: string; title: string; url: string };
type CourseData = {
  course: { id: string; name: string; code: string | null; teacherName: string | null };
  lectures: Lecture[];
  materials: Material[];
  references: Reference[];
};

export default function CoursePage() {
  const params = useParams();
  const id = params.id as string;
  const [data, setData] = useState<CourseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/student/courses/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error("Course not found");
        return r.json();
      })
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return <p className="text-red-600 text-right">{error ?? "حدث خطأ في تحميل المادة"}</p>;
  }

  const { course, lectures, materials, references } = data;

  return (
    <div className="space-y-6 text-right">
      <h1 className="text-3xl font-bold text-blue-900">{course.name}</h1>
      {course.teacherName && (
        <p className="text-gray-600">الدكتور: {course.teacherName}</p>
      )}

      <Tabs dir="rtl" defaultValue="lectures" className="w-full">
        <TabsList dir="rtl" className="flex justify-end gap-2">
          <TabsTrigger value="lectures" className="px-4 py-2 bg-blue-200 text-blue-900 rounded hover:bg-blue-300">
            المحاضرات
          </TabsTrigger>
          <TabsTrigger value="extra" className="px-4 py-2 bg-blue-200 text-blue-900 rounded hover:bg-blue-300">
            الملفات الإضافية
          </TabsTrigger>
          <TabsTrigger value="resources" className="px-4 py-2 bg-blue-200 text-blue-900 rounded hover:bg-blue-300">
            المراجع الخارجية
          </TabsTrigger>
        </TabsList>

        <TabsContent value="lectures" className="mt-6">
          {lectures.length === 0 ? (
            <p className="text-gray-500">لا توجد محاضرات بعد</p>
          ) : (
            lectures.map((lec) => (
              <Card key={lec.id} className="mb-4 shadow bg-white">
                <CardHeader>
                  <CardTitle className="text-xl text-blue-700">{lec.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {lec.description && <p className="text-gray-700">{lec.description}</p>}
                  {lec.fileUrl ? (
                    <a href={lec.fileUrl} target="_blank" rel="noreferrer">
                      <Button className="bg-blue-700 text-white hover:bg-blue-800">تحميل الملف</Button>
                    </a>
                  ) : (
                    <p className="text-gray-400 text-sm">لا يوجد ملف مرفق</p>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="extra" className="mt-6">
          {materials.length === 0 ? (
            <p className="text-gray-500">لا توجد ملفات إضافية</p>
          ) : (
            materials.map((mat) => (
              <Card key={mat.id} className="mb-4 shadow bg-white">
                <CardHeader>
                  <CardTitle className="text-xl text-blue-700">{mat.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <a href={mat.fileUrl} target="_blank" rel="noreferrer">
                    <Button className="bg-blue-700 text-white hover:bg-blue-800">تحميل الملف</Button>
                  </a>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="resources" className="mt-6">
          {references.length === 0 ? (
            <p className="text-gray-500">لا توجد مراجع خارجية</p>
          ) : (
            references.map((ref) => (
              <Card key={ref.id} className="mb-4 shadow bg-white">
                <CardHeader>
                  <CardTitle className="text-xl text-blue-700">{ref.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <a href={ref.url} target="_blank" rel="noreferrer">
                    <Button className="bg-blue-700 text-white hover:bg-blue-800">فتح الرابط</Button>
                  </a>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
