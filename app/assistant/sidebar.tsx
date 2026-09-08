"use client";

import { Separator } from "@/components/ui/separator";
import { Home, BookOpen, ClipboardList, Bell, Calendar, CalendarDays } from "lucide-react";
import { SidebarItem } from "@/components/shared/sidebar-item";

export default function SidebarContent() {
  return (
    <nav className="flex flex-col gap-1 text-right">
      <SidebarItem icon={<Home size={20} />} label="الصفحة الرئيسية" href="/assistant/dashboard" />
      <SidebarItem icon={<BookOpen size={20} />} label="المواد" href="/assistant/dashboard/courses" />
      <SidebarItem icon={<ClipboardList size={20} />} label="الوظائف" href="/assistant/dashboard/assignments" />
      <SidebarItem icon={<Bell size={20} />} label="الإعلانات" href="/assistant/dashboard/announcements" />
      <SidebarItem icon={<Calendar size={20} />} label="الأوقات المتاحة" href="/assistant/dashboard/availability" />
      <SidebarItem icon={<CalendarDays size={20} />} label="الجدول الدراسي" href="/assistant/dashboard/schedule" />

      <Separator className="my-2 bg-brand-beige/20" />
    </nav>
  );
}
