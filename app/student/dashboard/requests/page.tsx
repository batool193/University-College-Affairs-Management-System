"use client";

import { useEffect, useState } from "react";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import { REQUEST_TYPE_OPTIONS, getRequestStatusLabel } from "@/lib/requests";
import { getAcademicYearLabel, getClassSectionLabel, getSpecializationLabel } from "@/lib/academic";
import RequestFields from "@/components/RequestFields";

type RequestItem = {
  id: string;
  category: string;
  type: string;
  typeLabel: string;
  status: string;
  responseMessage: string | null;
  createdAt: string | null;
};

type RequestDetail = RequestItem & {
  fields: Record<string, string>;
  academicYear: string | null;
  classSection: string | null;
  specialization: string | null;
  supervisorName: string | null;
  updatedAt: string | null;
  history: { id: string; status: string; note: string | null; createdAt: string | null; changedByName: string | null }[];
};

const STATUS_COLOR: Record<string, string> = {
  new: "text-yellow-600 bg-yellow-50",
  in_progress: "text-blue-600 bg-blue-50",
  approved: "text-green-600 bg-green-50",
  rejected: "text-red-600 bg-red-50",
};

function formatDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("ar-SY", { year: "numeric", month: "short", day: "numeric" });
}

function formatDateTime(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("ar-SY", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function RequestsPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loadingReqs, setLoadingReqs] = useState(true);

  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    fetch("/api/student/requests")
      .then((r) => r.json())
      .then((d) => setRequests(d.requests ?? []))
      .finally(() => setLoadingReqs(false));
  }, [user?.id]);

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/student/requests/${id}`);
      const data = await res.json();
      if (res.ok) setDetail(data.request);
    } finally {
      setDetailLoading(false);
    }
  };

  const officialDocs = REQUEST_TYPE_OPTIONS.filter((o) => o.category === "official_document");
  const academicRequests = REQUEST_TYPE_OPTIONS.filter((o) => o.category === "academic_request");

  return (
    <div className="p-6 space-y-6" dir="rtl">
      <header className="text-right">
        <h1 className="text-3xl font-bold text-blue-900">الطلبات</h1>
        <p className="text-gray-600 mt-1">هنا يمكنك تقديم وتتبع جميع الطلبات الجامعية</p>
      </header>

      {/* طلباتي السابقة */}
      <section>
        <h2 className="text-xl font-bold text-blue-800 mb-3">طلباتي</h2>
        {loadingReqs ? (
          <div className="space-y-2">
            {[1, 2].map((i) => <Skeleton key={i} className="h-16 rounded" />)}
          </div>
        ) : requests.length === 0 ? (
          <p className="text-gray-500 text-sm">لم تقدم أي طلبات حتى الآن</p>
        ) : (
          <div className="space-y-3">
            {requests.map((r) => (
              <button
                key={r.id}
                onClick={() => openDetail(r.id)}
                className="w-full text-right border rounded-lg p-4 bg-white shadow-sm hover:shadow-md transition"
              >
                <div className="flex flex-row-reverse justify-between items-start">
                  <div>
                    <p className="font-semibold text-gray-800">{r.typeLabel}</p>
                    <p className="text-xs text-gray-500 mt-1">{formatDate(r.createdAt)}</p>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS_COLOR[r.status] ?? "text-gray-600"}`}>
                    {getRequestStatusLabel(r.status)}
                  </span>
                </div>
                {r.responseMessage && (
                  <div className="mt-2 bg-gray-50 border rounded p-2 text-sm text-gray-700">
                    <span className="font-semibold">رد المشرف:</span> {r.responseMessage}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* تقديم طلب جديد */}
      <section>
        <h2 className="text-xl font-bold text-blue-800 mb-3">تقديم طلب جديد</h2>
        <Accordion dir="rtl" type="single" collapsible className="w-full">

          <AccordionItem value="official-docs" className="border rounded mb-4">
            <AccordionTrigger className="text-right px-4 py-3 text-lg font-semibold flex justify-between">
              وثائق رسمية
            </AccordionTrigger>
            <AccordionContent className="px-4 py-3 space-y-3">
              {officialDocs.map((item) => (
                <div key={item.value} className="flex justify-between items-center py-2 border-b text-right last:border-0">
                  <span className="font-medium">{item.label}</span>
                  <Link href={`/student/dashboard/requests/${item.value}`}>
                    <button className="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 transition">
                      تقديم الطلب
                    </button>
                  </Link>
                </div>
              ))}
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="academic-requests" className="border rounded mb-4">
            <AccordionTrigger className="text-right px-4 py-3 text-lg font-semibold flex justify-between">
              طلبات أكاديمية
            </AccordionTrigger>
            <AccordionContent className="px-4 py-3 space-y-3">
              {academicRequests.map((item) => (
                <div key={item.value} className="flex justify-between items-center py-2 border-b text-right last:border-0">
                  <span className="font-medium">{item.label}</span>
                  <Link href={`/student/dashboard/requests/${item.value}`}>
                    <button className="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 transition">
                      تقديم الطلب
                    </button>
                  </Link>
                </div>
              ))}
            </AccordionContent>
          </AccordionItem>

        </Accordion>
      </section>

      {/* Request details dialog */}
      <Dialog open={!!detail || detailLoading} onOpenChange={(o) => { if (!o) setDetail(null); }}>
        <DialogContent dir="rtl" className="max-w-lg space-y-4 max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">تفاصيل الطلب</DialogTitle>
          </DialogHeader>

          {detailLoading || !detail ? (
            <p className="text-gray-500 text-sm">جاري التحميل...</p>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-lg">{detail.typeLabel}</span>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS_COLOR[detail.status] ?? "text-gray-600"}`}>
                  {getRequestStatusLabel(detail.status)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-gray-700 bg-gray-50 rounded p-3">
                <div><span className="font-medium">تاريخ التقديم:</span> {formatDate(detail.createdAt)}</div>
                <div><span className="font-medium">السنة الدراسية:</span> {detail.academicYear ? getAcademicYearLabel(detail.academicYear) : "—"}</div>
                <div><span className="font-medium">الشعبة:</span> {detail.classSection ? getClassSectionLabel(detail.classSection) : "—"}</div>
                <div><span className="font-medium">التخصص:</span> {detail.specialization ? getSpecializationLabel(detail.specialization) : "—"}</div>
                <div className="col-span-2"><span className="font-medium">المشرف المسؤول:</span> {detail.supervisorName ?? "—"}</div>
              </div>

              <div>
                <h3 className="font-semibold mb-2">بيانات الطلب</h3>
                <RequestFields type={detail.type} fields={detail.fields} />
              </div>

              <div>
                <h3 className="font-semibold mb-2">المرفقات</h3>
                <p className="text-gray-500">لا توجد مرفقات لهذا الطلب</p>
              </div>

              {detail.responseMessage && (
                <div className="bg-blue-50 border border-blue-200 rounded p-3">
                  <span className="font-semibold">رد المشرف:</span> {detail.responseMessage}
                </div>
              )}

              <div>
                <h3 className="font-semibold mb-2">سجل الحالة</h3>
                <ol className="space-y-2 border-r-2 border-gray-200 pr-3">
                  {detail.history.map((h) => (
                    <li key={h.id} className="text-gray-700">
                      <span className="font-medium">{getRequestStatusLabel(h.status)}</span>
                      {" — "}
                      <span className="text-gray-500">{formatDateTime(h.createdAt)}</span>
                      {h.changedByName && <span className="text-gray-500"> ({h.changedByName})</span>}
                      {h.note && <div className="text-gray-600 mt-0.5">{h.note}</div>}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
