"use client";

import { Separator } from "@/components/ui/separator";
import { Home, FileText, Bell, Calendar } from "lucide-react";
import Link from "next/link";

export default function SidebarContent() {
  return (
    <nav className="flex flex-col gap-4 text-lg text-right">
      <SidebarItem icon={<Home size={20} />} label="الصفحة الرئيسية" href="/supervisor/dashboard" />
      <SidebarItem icon={<FileText size={20} />} label="الطلبات" href="/supervisor/dashboard/requests" />
      <SidebarItem icon={<Bell size={20} />} label="الإعلانات" href="/supervisor/dashboard/announcements" />
      <SidebarItem icon={<Calendar size={20} />} label="الجدول" href="/supervisor/dashboard/schedule" />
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
