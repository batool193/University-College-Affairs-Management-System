"use client";

import { DashboardShell } from "@/components/shared/dashboard-shell";
import SidebarContent from "./sidebar";
import type { User } from "@/lib/auth";

export default function AssistantLayout({
  user,
  children,
}: {
  user: User;
  children: React.ReactNode;
}) {
  return (
    <DashboardShell user={user} title="منصة المعيد" sidebar={<SidebarContent />}>
      {children}
    </DashboardShell>
  );
}
