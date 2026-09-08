"use client";

import { Separator } from "@/components/ui/separator";
import {
  Home,
  Users,
  UserCog,
  GraduationCap,
  CalendarDays,
  School,
  CalendarClock,
} from "lucide-react";
import { SidebarItem, SidebarSectionLabel } from "@/components/shared/sidebar-item";

export default function SidebarContent() {
  return (
    <nav className="flex flex-col gap-1 text-right">
      {/* الصفحة الرئيسية */}
      <SidebarItem icon={<Home size={20} />} label="الصفحة الرئيسية" href="/admin/dashboard" />

      <Separator className="my-2 bg-brand-beige/20" />

      {/* عنوان قسم المستخدمين */}
      <SidebarSectionLabel>إدارة المستخدمين</SidebarSectionLabel>

      <SidebarItem icon={<School size={20} />} label="إدارة الطلاب" href="/admin/dashboard/students" />
      <SidebarItem icon={<Users size={20} />} label="إدارة المشرفين" href="/admin/dashboard/supervisors" />
      <SidebarItem icon={<UserCog size={20} />} label="إدارة الدكاترة" href="/admin/dashboard/teachers" />
      <SidebarItem icon={<GraduationCap size={20} />} label="إدارة المعيدين" href="/admin/dashboard/assistants" />

      <Separator className="my-2 bg-brand-beige/20" />

      {/* قسم الجدول */}
      <SidebarSectionLabel>إدارة الجداول</SidebarSectionLabel>

      <SidebarItem icon={<CalendarDays size={20} />} label="توليد البرنامج" href="/admin/dashboard/schedule-generator" />
      <SidebarItem icon={<CalendarClock size={20} />} label="عرض الجداول" href="/admin/dashboard/schedule" />

      <Separator className="my-2 bg-brand-beige/20" />
    </nav>
  );
}
