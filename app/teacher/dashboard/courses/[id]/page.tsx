"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, FileText, ExternalLink, Download, Trash2 } from "lucide-react";
import { getAcademicYearLabel, getSemesterLabel, getClassSectionLabel } from "@/lib/academic";

type Lecture = { id: string; title: string; description: string | null; fileUrl: string | null };
type Material = { id: string; title: string; fileUrl: string };
type Reference = { id: string; title: string; url: string };
type Assistant = { id: string; assistantId: string; name: string | null; email: string | null };
type CourseData = {
  course: { id: string; name: string; code: string | null; academicYear: string; classSection: string | null; semester: string };
  lectures: Lecture[];
  materials: Material[];
  references: Reference[];
};

export default function CourseDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<CourseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("lectures");

  const [assistants, setAssistants] = useState<Assistant[]>([]);
  const [addEmail, setAddEmail] = useState("");
  const [addError, setAddError] = useState("");
  const [addSuccess, setAddSuccess] = useState("");
  const [addSubmitting, setAddSubmitting] = useState(false);

  const loadAssistants = (courseId: string) =>
    fetch(`/api/teacher/courses/${courseId}/assistants`)
      .then((r) => r.json())
      .then((d) => setAssistants(d.assistants ?? []));

  useEffect(() => {
    if (!id) return;
    fetch(`/api/teacher/courses/${id}`)
      .then((r) => {
        if (!r.ok) { router.push("/teacher/dashboard/courses"); return null; }
        return r.json();
      })
      .then((d) => { if (d) { setData(d); loadAssistants(id); } })
      .finally(() => setLoading(false));
  }, [id, router]);

  if (loading) return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;
  if (!data) return null;

  const { course, lectures, materials, references } = data;

  return (
    <div dir="rtl" className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-blue-900">{course.name}</h1>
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
          { key: "assistants", label: "المعيدون" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-t ${tab === t.key ? "bg-blue-600 text-white" : "bg-gray-200"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white border shadow rounded-lg p-5">
        {tab === "lectures" && (
          <div className="space-y-4">
            {lectures.length === 0 ? (
              <p className="text-gray-600">لا يوجد محاضرات بعد.</p>
            ) : (
              <div className="space-y-3">
                {lectures.map((lec) => (
                  <div key={lec.id} className="border rounded-lg p-4 shadow hover:shadow-md transition">
                    <h3 className="font-semibold mb-1">{lec.title}</h3>
                    {lec.description && <p className="text-gray-500 text-sm mb-2">{lec.description}</p>}
                    {lec.fileUrl ? (
                      <a
                        href={lec.fileUrl}
                        target="_blank"
                        className="flex items-center gap-2 text-blue-600 hover:text-blue-800 text-sm"
                      >
                        <FileText size={16} />
                        عرض الملف
                      </a>
                    ) : (
                      <span className="text-gray-400 text-sm">لا يوجد ملف</span>
                    )}
                  </div>
                ))}
              </div>
            )}
            <Link
              href={`/teacher/dashboard/courses/${course.id}/lectures/new`}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition w-fit"
            >
              <Plus size={18} />
              إضافة محاضرة جديدة
            </Link>
          </div>
        )}

        {tab === "files" && (
          <div className="space-y-4">
            {materials.length === 0 ? (
              <p className="text-gray-600">لا يوجد ملفات إضافية.</p>
            ) : (
              <div className="space-y-3">
                {materials.map((file) => (
                  <div key={file.id} className="border rounded-lg p-4 shadow hover:shadow-md transition flex justify-between items-center">
                    <span>{file.title}</span>
                    <a href={file.fileUrl} target="_blank" className="flex items-center gap-1 text-blue-600 hover:text-blue-800 text-sm">
                      <Download size={16} />
                      تحميل
                    </a>
                  </div>
                ))}
              </div>
            )}
            <Link
              href={`/teacher/dashboard/courses/${course.id}/extra-files/new`}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition w-fit"
            >
              <Plus size={18} />
              إضافة ملف جديد
            </Link>
          </div>
        )}

        {tab === "references" && (
          <div className="space-y-4">
            {references.length === 0 ? (
              <p className="text-gray-600">لا يوجد مراجع خارجية.</p>
            ) : (
              <div className="space-y-3">
                {references.map((ref) => (
                  <div key={ref.id} className="border rounded-lg p-4 shadow hover:shadow-md transition flex justify-between items-center">
                    <span>{ref.title}</span>
                    <a href={ref.url} target="_blank" className="flex items-center gap-1 text-blue-600 hover:text-blue-800 text-sm">
                      <ExternalLink size={16} />
                      فتح الرابط
                    </a>
                  </div>
                ))}
              </div>
            )}
            <Link
              href={`/teacher/dashboard/courses/${course.id}/references/new`}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition w-fit"
            >
              <Plus size={18} />
              إضافة مرجع جديد
            </Link>
          </div>
        )}
        {tab === "assistants" && (
          <div className="space-y-5">
            {/* Add assistant form */}
            <div>
              <h3 className="font-semibold text-sm mb-2">إضافة معيد بالبريد الإلكتروني</h3>
              <div className="flex gap-2 items-start">
                <input
                  type="email"
                  value={addEmail}
                  onChange={(e) => { setAddEmail(e.target.value); setAddError(""); setAddSuccess(""); }}
                  placeholder="example@email.com"
                  className="border rounded px-3 py-2 text-sm flex-1"
                />
                <button
                  disabled={addSubmitting || !addEmail.trim()}
                  onClick={async () => {
                    setAddError(""); setAddSuccess(""); setAddSubmitting(true);
                    try {
                      const res = await fetch(`/api/teacher/courses/${course.id}/assistants`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ email: addEmail }),
                      });
                      const d = await res.json();
                      if (!res.ok) { setAddError(d.error ?? "حدث خطأ"); return; }
                      setAddSuccess(`تم إضافة ${d.name} بنجاح`);
                      setAddEmail("");
                      await loadAssistants(course.id);
                    } finally { setAddSubmitting(false); }
                  }}
                  className="bg-teal-600 text-white px-4 py-2 rounded text-sm hover:bg-teal-700 disabled:opacity-50"
                >
                  {addSubmitting ? "..." : "إضافة"}
                </button>
              </div>
              {addError && <p className="text-red-600 text-sm mt-1">{addError}</p>}
              {addSuccess && <p className="text-green-600 text-sm mt-1">{addSuccess}</p>}
            </div>

            {/* Assistants list */}
            {assistants.length === 0 ? (
              <p className="text-gray-500 text-sm">لا يوجد معيدون مسندون لهذه المادة.</p>
            ) : (
              <div className="space-y-2">
                {assistants.map((a) => (
                  <div key={a.id} className="flex items-center justify-between border rounded-lg px-4 py-3 hover:bg-gray-50">
                    <div>
                      <p className="font-medium text-sm">{a.name ?? "—"}</p>
                      <p className="text-gray-500 text-xs">{a.email ?? "—"}</p>
                    </div>
                    <button
                      onClick={async () => {
                        await fetch(`/api/teacher/courses/${course.id}/assistants`, {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ linkId: a.id }),
                        });
                        setAssistants((prev) => prev.filter((x) => x.id !== a.id));
                      }}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
