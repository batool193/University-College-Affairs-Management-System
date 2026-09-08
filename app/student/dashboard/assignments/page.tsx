"use client";

import { useEffect, useState } from "react";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type AssignmentItem = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  courseName: string;
  fileUrl: string | null;
  submissionId: string | null;
  submissionStatus: string | null;
  submissionFileUrl: string | null;
  grade: string | null;
  feedback: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  pending: "لم تُسلَّم",
  submitted: "مُسلَّمة",
  graded: "مُقيَّمة",
  late: "متأخرة",
  returned: "مُعادة",
};

const STATUS_COLOR: Record<string, string> = {
  submitted: "text-green-600",
  graded: "text-blue-600",
  late: "text-orange-600",
  returned: "text-yellow-600",
  pending: "text-red-600",
};

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("ar-SY", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function StudentAssignmentsPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState<Record<string, boolean>>({});
  const [selectedFile, setSelectedFile] = useState<Record<string, File | null>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!user?.id) return;
    fetch("/api/student/assignments")
      .then((r) => r.json())
      .then((d) => setAssignments(d.assignments ?? []))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const handleFileChange = (id: string, file: File | null) => {
    setSelectedFile((prev) => ({ ...prev, [id]: file }));
  };

  const handleSubmit = async (id: string) => {
    const file = selectedFile[id];
    if (!file) return;

    setUploading((prev) => ({ ...prev, [id]: true }));

    // Upload file first
    const formData = new FormData();
    formData.append("file", file);
    formData.append("category", "assignment_submission");
    const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });

    if (!uploadRes.ok) {
      setUploading((prev) => ({ ...prev, [id]: false }));
      alert("فشل رفع الملف");
      return;
    }

    const { url } = await uploadRes.json();
    setUploading((prev) => ({ ...prev, [id]: false }));
    setSubmitting((prev) => ({ ...prev, [id]: true }));

    // Submit to assignment
    const submitRes = await fetch(`/api/student/assignments/${id}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileUrl: url }),
    });

    setSubmitting((prev) => ({ ...prev, [id]: false }));

    if (submitRes.ok) {
      setSubmitted((prev) => ({ ...prev, [id]: true }));
      setAssignments((prev) =>
        prev.map((a) =>
          a.id === id
            ? { ...a, submissionId: "done", submissionStatus: "submitted", submissionFileUrl: url }
            : a
        )
      );
    } else {
      alert("فشل إرسال الحل");
    }
  };

  const getProgress = (a: AssignmentItem) => {
    if (a.submissionStatus === "submitted" || a.submissionStatus === "graded") return 100;
    if (selectedFile[a.id]) return 50;
    return 0;
  };

  return (
    <div className="space-y-6">
      <header className="mb-4 text-right">
        <h1 className="text-3xl font-bold text-blue-900">الوظائف</h1>
        <p className="text-gray-600 mt-1">الوظائف المطلوبة من مواد الفصل الحالي</p>
      </header>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
        </div>
      ) : assignments.length === 0 ? (
        <p className="text-gray-500 text-right">لا توجد وظائف حالياً</p>
      ) : (
        <Accordion dir="rtl" type="single" collapsible className="w-full">
          {assignments.map((a) => {
            const isSubmitted = !!a.submissionId || submitted[a.id];
            const busy = uploading[a.id] || submitting[a.id];
            return (
              <AccordionItem key={a.id} value={a.id} className="border rounded mb-4">
                <AccordionTrigger className="text-right flex flex-row-reverse justify-between items-center px-4 py-3 text-lg font-semibold">
                  <span>
                    {a.title}
                    <span className="text-sm font-normal text-gray-500 mr-2">({a.courseName})</span>
                  </span>
                </AccordionTrigger>

                <AccordionContent className="px-4 py-3 text-right space-y-4">
                  {a.description && (
                    <div>
                      <p className="font-semibold text-blue-800">الوصف:</p>
                      <p className="text-gray-700 mt-1">{a.description}</p>
                    </div>
                  )}

                  <p>
                    <span className="font-semibold">تاريخ التسليم:</span> {formatDate(a.dueDate)}
                  </p>

                  <p>
                    <span className="font-semibold">الحالة:</span>{" "}
                    <span className={STATUS_COLOR[a.submissionStatus ?? "pending"]}>
                      {STATUS_LABEL[a.submissionStatus ?? "pending"]}
                    </span>
                  </p>

                  {a.grade && (
                    <p>
                      <span className="font-semibold">الدرجة:</span> {a.grade}
                    </p>
                  )}

                  {a.feedback && (
                    <div className="bg-gray-100 p-3 rounded border">
                      <p className="font-semibold text-blue-800">ملاحظات الدكتور:</p>
                      <p className="text-gray-700 mt-1">{a.feedback}</p>
                    </div>
                  )}

                  <div>
                    <p className="font-semibold mb-1">التقدم:</p>
                    <Progress value={getProgress(a)} className="h-3" />
                  </div>

                  {!isSubmitted ? (
                    <div className="space-y-2">
                      <label className="font-semibold block">رفع الحل:</label>
                      <input
                        type="file"
                        className="w-full border p-2 rounded cursor-pointer"
                        onChange={(e) => handleFileChange(a.id, e.target.files?.[0] ?? null)}
                        disabled={busy}
                      />
                      {selectedFile[a.id] && (
                        <div className="flex flex-row-reverse justify-between items-center bg-gray-100 p-2 rounded">
                          <p className="text-sm text-gray-700">
                            الملف: <span className="font-semibold">{selectedFile[a.id]!.name}</span>
                          </p>
                          <button
                            className="text-red-600 hover:text-red-800 text-sm"
                            onClick={() => handleFileChange(a.id, null)}
                          >
                            حذف
                          </button>
                        </div>
                      )}
                      <button
                        className="w-full bg-blue-700 text-white py-2 rounded mt-2 hover:bg-blue-800 transition disabled:opacity-50"
                        onClick={() => handleSubmit(a.id)}
                        disabled={!selectedFile[a.id] || busy}
                      >
                        {uploading[a.id] ? "جاري الرفع..." : submitting[a.id] ? "جاري الإرسال..." : "إرسال الحل"}
                      </button>
                    </div>
                  ) : (
                    <p className="text-green-600 font-semibold text-center mt-2">
                      ✔ تم إرسال الحل بنجاح
                    </p>
                  )}
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}
    </div>
  );
}
