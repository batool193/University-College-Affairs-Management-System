"use client";

import { useEffect, useState } from "react";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type RequestItem = {
  id: string;
  category: string;
  type: string;
  status: string;
  responseMessage: string | null;
  createdAt: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  new: "قيد المراجعة",
  in_progress: "قيد الإجراء",
  approved: "موافق عليه",
  rejected: "مرفوض",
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

export default function RequestsPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loadingReqs, setLoadingReqs] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/student/requests")
      .then((r) => r.json())
      .then((d) => setRequests(d.requests ?? []))
      .finally(() => setLoadingReqs(false));
  }, [user?.id]);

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
              <div key={r.id} className="border rounded-lg p-4 bg-white shadow-sm">
                <div className="flex flex-row-reverse justify-between items-start">
                  <div>
                    <p className="font-semibold text-gray-800">{r.type}</p>
                    <p className="text-xs text-gray-500 mt-1">{formatDate(r.createdAt)}</p>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS_COLOR[r.status] ?? "text-gray-600"}`}>
                    {STATUS_LABEL[r.status] ?? r.status}
                  </span>
                </div>
                {r.responseMessage && (
                  <div className="mt-2 bg-gray-50 border rounded p-2 text-sm text-gray-700">
                    <span className="font-semibold">رد المشرف:</span> {r.responseMessage}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* تقديم طلب جديد */}
      <section>
        <h2 className="text-xl font-bold text-blue-800 mb-3">تقديم طلب جديد</h2>
        <Accordion dir="rtl" type="single" collapsible className="w-full">

          {/* وثائق رسمية */}
          <AccordionItem value="official-docs" className="border rounded mb-4">
            <AccordionTrigger className="text-right px-4 py-3 text-lg font-semibold flex justify-between">
              وثائق رسمية
            </AccordionTrigger>
            <AccordionContent className="px-4 py-3 space-y-3">
              {[
                { label: "وثيقة دوام", href: "/student/dashboard/requests/attendance-document" },
                { label: "حياة جامعية", href: "/student/dashboard/requests/uni-life" },
                { label: "وثيقة ترفع", href: "/student/dashboard/requests/upgrade-document" },
                { label: "إشعار تخرج", href: "/student/dashboard/requests/grad-not" },
                { label: "مصدقة تخرج", href: "/student/dashboard/requests/grad-certifi" },
              ].map((item) => (
                <div key={item.href} className="flex justify-between items-center py-2 border-b text-right last:border-0">
                  <span className="font-medium">{item.label}</span>
                  <Link href={item.href}>
                    <button className="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 transition">
                      تقديم الطلب
                    </button>
                  </Link>
                </div>
              ))}
            </AccordionContent>
          </AccordionItem>

          {/* طلبات أكاديمية */}
          <AccordionItem value="academic-requests" className="border rounded mb-4">
            <AccordionTrigger className="text-right px-4 py-3 text-lg font-semibold flex justify-between">
              طلبات أكاديمية
            </AccordionTrigger>
            <AccordionContent className="px-4 py-3 space-y-3">
              {[
                { label: "طلب اعتراض", href: "/student/dashboard/requests/appeal" },
                { label: "شطب قيد", href: "/student/dashboard/requests/remove-enrollment" },
                { label: "إيقاف تسجيل", href: "/student/dashboard/requests/stop-registration" },
                { label: "طلب عام", href: "/student/dashboard/requests/general-request" },
              ].map((item) => (
                <div key={item.href} className="flex justify-between items-center py-2 border-b text-right last:border-0">
                  <span className="font-medium">{item.label}</span>
                  <Link href={item.href}>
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
    </div>
  );
}
