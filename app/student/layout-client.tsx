"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu, LogOut } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import SidebarContent from "./sidebar";
import NotificationBell from "@/components/student/notification-bell";
import { RoleBadge } from "@/components/role-badge";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import { getRoleConfig } from "@/lib/roles";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  const user = session?.user as AuthUser | undefined;
  const userRole = user?.role ?? "student";
  const roleConfig = getRoleConfig(userRole);

  async function handleLogout() {
    await authClient.signOut();
    router.push("/auth/student/login");
    router.refresh();
  }

  return (
    <main className="min-h-screen flex flex-col bg-gray-100">

      <nav className="w-full bg-gray-300 shadow px-6 py-4 flex flex-row-reverse justify-between items-center">

        {/* Right: profile + title */}
        <div dir="rtl" className="flex items-center gap-3">
          <DropdownMenu dir="rtl">
            <DropdownMenuTrigger asChild>
              <button>
                <Avatar className="cursor-pointer">
                  <AvatarFallback>{roleConfig.avatarFallback}</AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {isPending ? (
                <div className="p-2 space-y-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              ) : user ? (
                <div className="px-3 py-2">
                  <p className="font-medium text-sm text-right">{user.name}</p>
                  <p className="text-xs text-gray-500 text-right">{user.email}</p>
                  <div className="mt-1 text-right">
                    <RoleBadge role={userRole} />
                  </div>
                </div>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => router.push("/student/dashboard/profile")}
                className="flex flex-row-reverse gap-2 cursor-pointer"
              >
                الملف الشخصي
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleLogout}
                className="flex flex-row-reverse gap-2 text-red-600 cursor-pointer"
              >
                <LogOut size={16} />
                تسجيل الخروج
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="text-right">
            <h1 className="text-xl font-bold text-blue-800">منصة الطالب</h1>
            {user && !isPending && (
              <p className="text-xs text-gray-600">{user.name}</p>
            )}
          </div>
        </div>

        {/* Left: logo + mobile menu + notifications */}
        <div dir="rtl" className="flex items-center gap-4">
          <NotificationBell />

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="md:hidden">
              <Menu size={28} />
            </SheetTrigger>
            <SheetContent side="right" className="w-64">
              <SidebarContent />
            </SheetContent>
          </Sheet>

          <img
            src="/images/logo.png"
            alt="University Logo"
            className="w-10 h-10 object-contain"
          />
        </div>
      </nav>

      <div className="flex flex-row-reverse flex-1">
        <aside className="w-64 bg-gray-100 shadow-lg p-6 border-l hidden md:block h-screen sticky top-0">
          <SidebarContent />
        </aside>
        <section className="flex-1 p-6">{children}</section>
      </div>
    </main>
  );
}
