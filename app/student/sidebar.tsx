"use client";

import { Separator } from "@/components/ui/separator";
import {
  Home,
  BookOpen,
  GraduationCap,
  Bell,
  ClipboardList,
  Calendar,
  FileText,
} from "lucide-react";
import { SidebarItem } from "@/components/shared/sidebar-item";

export default function SidebarContent() {
  return (
    <nav className="flex flex-col gap-1 text-right">
      <SidebarItem icon={<Home size={20} />} label="الصفحة الرئيسية" href="/student/dashboard" />
      <SidebarItem icon={<BookOpen size={20} />} label="المواد" href="/student/dashboard/courses" />
      <SidebarItem icon={<GraduationCap size={20} />} label="العلامات" href="/student/dashboard/grades" />
      <SidebarItem icon={<Bell size={20} />} label="الإعلانات" href="/student/dashboard/announcements" />
      <SidebarItem icon={<FileText size={20} />} label="الطلبات" href="/student/dashboard/requests" />
      <SidebarItem icon={<ClipboardList size={20} />} label="الوظائف" href="/student/dashboard/assignments" />
      <SidebarItem icon={<Calendar size={20} />} label="الجدول" href="/student/dashboard/schedule" />

      <Separator className="my-2 bg-brand-beige/20" />
    </nav>
  );
}
