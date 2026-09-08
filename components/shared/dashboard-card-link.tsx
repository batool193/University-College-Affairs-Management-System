"use client";

import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * A whole dashboard card that navigates on click. Only ever wrap plain
 * content in it — never nest another Link/Button inside — since the card
 * itself is the single interactive element.
 */
export function DashboardCardLink({
  href,
  title,
  children,
  className,
  titleClassName,
  ariaLabel,
}: {
  href: string;
  title: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  titleClassName?: string;
  ariaLabel?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      className={cn(
        "block rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
    >
      <Card className="h-full border border-transparent shadow transition-all hover:shadow-lg hover:border-brand-brown/40">
        <CardHeader>
          <CardTitle className={cn("text-right", titleClassName)}>{title}</CardTitle>
        </CardHeader>
        <CardContent className="text-right">{children}</CardContent>
      </Card>
    </Link>
  );
}
