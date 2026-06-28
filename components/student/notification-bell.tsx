"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

export type Notification = {
  id: string;
  title: string;
  message: string;
  createdAt: string | null;
  read: boolean;
};

export default function NotificationBell() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!user) return;
    fetch("/api/student/notifications")
      .then((r) => r.json())
      .then((d) => setNotifications(d.notifications ?? []))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const markRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    await fetch("/api/student/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="relative cursor-pointer">
        <Bell className="w-6 h-6 text-gray-700" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs rounded-full px-1">
            {unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent className="w-72">
        <div dir="rtl" className="space-y-2 p-2">
          {loading && (
            <p className="text-center text-sm text-gray-500">جاري التحميل...</p>
          )}

          {!loading && notifications.length === 0 && (
            <p className="text-center text-sm text-gray-500">لا توجد إشعارات حالياً</p>
          )}

          {!loading &&
            notifications.slice(0, 5).map((n) => (
              <div
                key={n.id}
                onClick={() => markRead(n.id)}
                className={`p-2 rounded transition-all cursor-pointer ${
                  !n.read ? "bg-blue-50" : "bg-white"
                } hover:bg-blue-100 hover:shadow-sm`}
              >
                <p className="font-semibold text-sm truncate">{n.title}</p>
                <p className="text-xs text-gray-600 truncate">{n.message}</p>
              </div>
            ))}

          {!loading && notifications.length > 0 && (
            <DropdownMenuItem
              className="text-center text-blue-700 font-semibold cursor-pointer"
              onClick={() => router.push("/student/dashboard/notifications")}
            >
              عرض كل الإشعارات
            </DropdownMenuItem>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
