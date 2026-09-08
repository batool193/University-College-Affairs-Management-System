"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu, LogOut, UserRound } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { RoleBadge } from "@/components/role-badge";
import { authClient } from "@/lib/auth-client";
import type { User } from "@/lib/auth";
import { getRoleConfig } from "@/lib/roles";

/**
 * Shared navy topbar + sidebar chrome reused by every role's layout-client.tsx.
 * Each role keeps its own SidebarContent (nav items differ per role) and
 * passes it in as `sidebar`; only the surrounding shell is common.
 */
export function DashboardShell({
  user,
  title,
  sidebar,
  profileHref,
  notificationSlot,
  children,
}: {
  user: User;
  title: string;
  sidebar: React.ReactNode;
  profileHref?: string;
  notificationSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const userRole = user.role ?? "student";
  const roleConfig = getRoleConfig(userRole);

  async function handleLogout() {
    await authClient.signOut();
    router.push("/auth/student/login");
    router.refresh();
  }

  return (
    <main className="min-h-screen flex flex-col bg-brand-gray/30">
      <nav className="w-full bg-brand-navy shadow px-6 py-4 flex flex-row-reverse justify-between items-center">
        <div dir="rtl" className="flex items-center gap-3">
          <DropdownMenu dir="rtl">
            <DropdownMenuTrigger asChild>
              <button>
                <Avatar className="cursor-pointer ring-2 ring-brand-beige/40">
                  <AvatarFallback className="bg-brand-brown text-white">
                    {roleConfig.avatarFallback}
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-3 py-2">
                <p className="font-medium text-sm text-right">{user.name}</p>
                <p className="text-xs text-gray-500 text-right">{user.email}</p>
                <div className="mt-1 text-right">
                  <RoleBadge role={userRole} />
                </div>
              </div>
              <DropdownMenuSeparator />
              {profileHref && (
                <DropdownMenuItem
                  onClick={() => router.push(profileHref)}
                  className="flex flex-row-reverse gap-2 cursor-pointer"
                >
                  <UserRound size={16} />
                  الملف الشخصي
                </DropdownMenuItem>
              )}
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
            <h1 className="text-xl font-bold text-brand-beige">{title}</h1>
            <p className="text-xs text-white/70">{user.name}</p>
          </div>
        </div>

        <div dir="rtl" className="flex items-center gap-4">
          {notificationSlot}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="md:hidden text-white">
              <Menu size={28} />
            </SheetTrigger>
            <SheetContent side="right" className="w-64 bg-brand-navy border-none p-4">
              {sidebar}
            </SheetContent>
          </Sheet>

          <Image
            src="/images/logo.png"
            alt="University Logo"
            width={40}
            height={40}
            className="w-10 h-10 object-contain rounded-full bg-white/10 p-0.5"
          />
        </div>
      </nav>

      <div className="flex flex-row-reverse flex-1">
        <aside className="w-64 bg-brand-navy shadow-lg p-4 hidden md:block h-screen sticky top-0 overflow-y-auto">
          {sidebar}
        </aside>
        <section className="flex-1 p-6">{children}</section>
      </div>
    </main>
  );
}
