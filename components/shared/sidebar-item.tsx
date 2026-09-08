"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * A single sidebar navigation link, styled for the navy dashboard sidebar.
 * Shared across every role's sidebar.tsx to avoid re-declaring the same
 * markup five times with slightly different hover colors.
 */
export function SidebarItem({
  icon,
  label,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  href: string;
}) {
  const pathname = usePathname();
  const active = pathname === href;

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-row-reverse items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        active
          ? "bg-brand-brown text-white"
          : "text-brand-beige/90 hover:bg-brand-brown/30 hover:text-white"
      )}
    >
      {icon}
      {label}
    </Link>
  );
}

/** A small uppercase-ish section label between groups of sidebar links. */
export function SidebarSectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="pr-3 text-xs text-brand-beige/60">{children}</p>;
}
