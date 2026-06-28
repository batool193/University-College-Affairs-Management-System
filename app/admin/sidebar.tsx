"use client";

import { Separator } from "@/components/ui/separator";
import {
  Home,
  Users,
  UserCog,
  GraduationCap,
  CalendarDays,
} from "lucide-react";
import Link from "next/link";

export default function SidebarContent() {
  return (
    <nav className="flex flex-col gap-4 text-lg text-right">

      {/* الصفحة الرئيسية */}
      <SidebarItem
        icon={<Home size={20} />}
        label="الصفحة الرئيسية"
        href="/admin/dashboard"
      />

      <Separator className="my-2" />

      {/* عنوان قسم المستخدمين */}
      <p className="text-gray-500 text-sm pr-2">إدارة المستخدمين</p>

      {/* إدارة المشرفين */}
      <SidebarItem
        icon={<Users size={20} />}
        label="إدارة المشرفين"
        href="/admin/dashboard/supervisors"
      />

      {/* إدارة الدكاترة */}
      <SidebarItem
        icon={<UserCog size={20} />}
        label="إدارة الدكاترة"
        href="/admin/dashboard/teachers"
      />

      {/* إدارة المعيدين */}
      <SidebarItem
        icon={<GraduationCap size={20} />}
        label="إدارة المعيدين"
        href="/admin/dashboard/assistants"
      />

      <Separator className="my-2" />

      {/* قسم الجدول */}
      <p className="text-gray-500 text-sm pr-2">إدارة الجداول</p>

      {/* توليد البرنامج */}
      <SidebarItem
        icon={<CalendarDays size={20} />}
        label="توليد البرنامج"
        href="/admin/dashboard/schedule-generator"
      />

      <Separator className="my-2" />

    </nav>
  );
}

function SidebarItem({
  icon,
  label,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex flex-row-reverse items-center gap-2 text-gray-700 hover:text-blue-600 transition"
    >
      {icon}
      {label}
    </Link>
  );
}