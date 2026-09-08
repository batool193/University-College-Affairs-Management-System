"use client";

import { Separator } from "@/components/ui/separator";
import { Home, FileText, Bell, Calendar } from "lucide-react";
import { SidebarItem } from "@/components/shared/sidebar-item";

export default function SidebarContent() {
  return (
    <nav className="flex flex-col gap-1 text-right">
      <SidebarItem icon={<Home size={20} />} label="الصفحة الرئيسية" href="/supervisor/dashboard" />
      <SidebarItem icon={<FileText size={20} />} label="الطلبات" href="/supervisor/dashboard/requests" />
      <SidebarItem icon={<Bell size={20} />} label="الإعلانات" href="/supervisor/dashboard/announcements" />
      <SidebarItem icon={<Calendar size={20} />} label="الجدول" href="/supervisor/dashboard/schedule" />
      <Separator className="my-2 bg-brand-beige/20" />
    </nav>
  );
}
