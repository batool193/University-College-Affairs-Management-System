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
  FolderKanban,
} from "lucide-react";
import Link from "next/link";

export default function SidebarContent() {
  return (
    <nav className="flex flex-col gap-4 text-lg text-right">

      <SidebarItem icon={<Home size={20} />} label="الصفحة الرئيسية" href="/student/dashboard" />
      <SidebarItem icon={<BookOpen size={20} />} label="المواد" href="/student/dashboard/courses" />
      <SidebarItem icon={<GraduationCap size={20} />} label="العلامات" href="/student/dashboard/grades" />
      <SidebarItem icon={<Bell size={20} />} label="الإعلانات" href="/student/dashboard/announcements" />
      <SidebarItem icon={<FileText size={20} />} label="الطلبات" href="/student/dashboard/requests" />
      <SidebarItem icon={<ClipboardList size={20} />} label="الوظائف" href="/student/dashboard/assignments" />
      <SidebarItem icon={<Calendar size={20} />} label="الجدول" href="/student/dashboard/schedule" />
      <SidebarItem icon={<FolderKanban size={20} />} label="المشاريع" href="/student/dashboard/projects" />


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