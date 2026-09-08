"use client";

import { useEffect, useState } from "react";
import { CheckCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

type Notification = {
  id: string;
  title: string;
  message: string;
  createdAt: string | null;
  read: boolean;
};

function formatDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("ar-SY", { year: "numeric", month: "short", day: "numeric" });
}

export default function NotificationsPage() {
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    fetch("/api/student/notifications")
      .then((r) => r.json())
      .then((d) => setNotifications(d.notifications ?? []))
      .finally(() => setLoading(false));
  }, [user?.id]);

  function markAllAsRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    // fire-and-forget mark all as read
    notifications
      .filter((n) => !n.read)
      .forEach((n) =>
        fetch("/api/student/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: n.id }),
        })
      );
  }

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-blue-800">الإشعارات</h1>
        <button
          onClick={markAllAsRead}
          className="text-sm bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          تحديد الكل كمقروء
        </button>
      </div>

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded" />)}
        </div>
      )}

      {!loading && notifications.length === 0 && (
        <p className="text-gray-500">لا توجد إشعارات حالياً</p>
      )}

      <div className="space-y-4">
        {!loading &&
          notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 rounded shadow bg-white border ${
                !n.read ? "border-blue-400 bg-blue-50" : "border-gray-200"
              }`}
            >
              <div className="flex justify-between items-center">
                <h2 className="font-semibold text-lg">{n.title}</h2>
                {!n.read && <CheckCircle className="text-blue-600 w-5 h-5" />}
              </div>
              <p className="text-gray-600 text-sm mt-1">{n.message}</p>
              <p className="text-gray-400 text-xs mt-2">{formatDate(n.createdAt)}</p>
            </div>
          ))}
      </div>
    </div>
  );
}
