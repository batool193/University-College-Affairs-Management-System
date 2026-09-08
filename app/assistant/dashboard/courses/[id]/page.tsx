"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { FileText, ExternalLink, Download, Plus } from "lucide-react";
import Link from "next/link";
import { getAcademicYearLabel, getSemesterLabel, getClassSectionLabel } from "@/lib/academic";

type Lecture = { id: string; title: string; description: string | null; fileUrl: string | null };
type Material = { id: string; title: string; fileUrl: string };
type Reference = { id: string; title: string; url: string };
type CourseData = {
  course: { id: string; name: string; code: string | null; academicYear: string; classSection: string | null; semester: string };
  lectures: Lecture[];
  materials: Material[];
  references: Reference[];
};

export default function AssistantCourseDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<CourseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("lectures");

  useEffect(() => {
    if (!id) return;
    fetch(`/api/assistant/courses/${id}`)
      .then((r) => {
        if (!r.ok) { router.push("/assistant/dashboard/courses"); return null; }
        return r.json();
      })
      .then((d) => { if (d) setData(d); })
      .finally(() => setLoading(false));
  }, [id, router]);

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;
  if (!data) return null;

  const { course, lectures, materials, references } = data;

  return (
    <div dir="rtl" className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-teal-900">{course.name}</h1>
        <p className="text-gray-500 text-sm mt-1">
          {getAcademicYearLabel(course.academicYear)}{course.classSection ? ` — ${getClassSectionLabel(course.classSection)}` : ""} | {getSemesterLabel(course.semester)}
          {course.code ? ` | ${course.code}` : ""}
        </p>
      </div>

      <div className="flex gap-3 border-b pb-2">
        {[
          { key: "lectures", label: "المحاضرات" },
          { key: "files", label: "الملفات الإضافية" },
          { key: "references", label: "المراجع الخارجية" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-t ${tab === t.key ? "bg-teal-600 text-white" : "bg-gray-200"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white border shadow rounded-lg p-5">
        {tab === "lectures" && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <Link href={`/assistant/dashboard/courses/${id}/lectures/new`} className="flex items-center gap-1 bg-teal-600 text-white text-sm px-3 py-1.5 rounded hover:bg-teal-700 transition">
                <Plus size={16} /> إضافة محاضرة
              </Link>
            </div>
            {lectures.length === 0 ? <p className="text-gray-600">لا يوجد محاضرات بعد.</p> : lectures.map((lec) => (
              <div key={lec.id} className="border rounded-lg p-4 shadow hover:shadow-md transition">
                <h3 className="font-semibold mb-1">{lec.title}</h3>
                {lec.description && <p className="text-gray-500 text-sm mb-2">{lec.description}</p>}
                {lec.fileUrl ? (
                  <a href={lec.fileUrl} target="_blank" className="flex items-center gap-2 text-teal-600 hover:text-teal-800 text-sm">
                    <FileText size={16} /> عرض الملف
                  </a>
                ) : (
                  <span className="text-gray-400 text-sm">لا يوجد ملف</span>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "files" && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <Link href={`/assistant/dashboard/courses/${id}/extra-files/new`} className="flex items-center gap-1 bg-teal-600 text-white text-sm px-3 py-1.5 rounded hover:bg-teal-700 transition">
                <Plus size={16} /> إضافة ملف
              </Link>
            </div>
            {materials.length === 0 ? <p className="text-gray-600">لا يوجد ملفات إضافية.</p> : materials.map((file) => (
              <div key={file.id} className="border rounded-lg p-4 shadow hover:shadow-md transition flex justify-between items-center">
                <span>{file.title}</span>
                <a href={file.fileUrl} target="_blank" className="flex items-center gap-1 text-teal-600 hover:text-teal-800 text-sm">
                  <Download size={16} /> تحميل
                </a>
              </div>
            ))}
          </div>
        )}

        {tab === "references" && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <Link href={`/assistant/dashboard/courses/${id}/references/new`} className="flex items-center gap-1 bg-teal-600 text-white text-sm px-3 py-1.5 rounded hover:bg-teal-700 transition">
                <Plus size={16} /> إضافة مرجع
              </Link>
            </div>
            {references.length === 0 ? <p className="text-gray-600">لا يوجد مراجع خارجية.</p> : references.map((ref) => (
              <div key={ref.id} className="border rounded-lg p-4 shadow hover:shadow-md transition flex justify-between items-center">
                <span>{ref.title}</span>
                <a href={ref.url} target="_blank" className="flex items-center gap-1 text-teal-600 hover:text-teal-800 text-sm">
                  <ExternalLink size={16} /> فتح الرابط
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
