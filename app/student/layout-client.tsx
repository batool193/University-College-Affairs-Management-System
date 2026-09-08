"use client";

import { DashboardShell } from "@/components/shared/dashboard-shell";
import SidebarContent from "./sidebar";
import NotificationBell from "@/components/student/notification-bell";
import type { User } from "@/lib/auth";

export default function StudentLayout({
  user,
  children,
}: {
  user: User;
  children: React.ReactNode;
}) {
  return (
    <DashboardShell
      user={user}
      title="منصة الطالب"
      sidebar={<SidebarContent />}
      profileHref="/student/dashboard/profile"
      notificationSlot={<NotificationBell />}
    >
      {children}
    </DashboardShell>
  );
}
