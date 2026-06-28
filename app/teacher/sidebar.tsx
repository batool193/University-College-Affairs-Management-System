"use client";

import { Separator } from "@/components/ui/separator";
import { Home, BookOpen, Bell, ClipboardList, Calendar, Clock } from "lucide-react";
import Link from "next/link";

export default function SidebarContent() {
  return (
    <nav className="flex flex-col gap-4 text-lg text-right">
      <SidebarItem icon={<Home size={20} />} label="الصفحة الرئيسية" href="/teacher/dashboard" />
      <SidebarItem icon={<BookOpen size={20} />} label="المواد" href="/teacher/dashboard/courses" />
      <SidebarItem icon={<Bell size={20} />} label="الإعلانات" href="/teacher/dashboard/announcements" />
      <SidebarItem icon={<ClipboardList size={20} />} label="الوظائف" href="/teacher/dashboard/assignments" />
      <SidebarItem icon={<Calendar size={20} />} label="الجدول" href="/teacher/dashboard/schedule" />
      <SidebarItem icon={<Clock size={20} />} label="الأوقات المتاحة" href="/teacher/dashboard/availability" />
      <Separator className="my-2" />
    </nav>
  );
}

function SidebarItem({ icon, label, href }: { icon: React.ReactNode; label: string; href: string }) {
  return (
    <Link href={href} className="flex flex-row-reverse items-center gap-2 text-gray-700 hover:text-blue-600 transition">
      {icon}
      {label}
    </Link>
  );
}
