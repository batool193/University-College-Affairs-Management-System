import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const TITLE_COLOR: Record<"blue" | "teal", string> = {
  blue: "text-brand-navy",
  teal: "text-brand-navy",
};

export function PageHeader({
  title,
  description,
  loading,
  size = "lg",
  color = "blue",
  className,
  actions,
}: {
  title: string;
  description?: string;
  loading?: boolean;
  size?: "lg" | "md";
  color?: "blue" | "teal";
  className?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-3 text-right", className)}>
      <div>
        <h1 className={cn("font-bold", TITLE_COLOR[color], size === "lg" ? "text-3xl" : "text-2xl")}>
          {title}
        </h1>
        {loading ? (
          <Skeleton className="h-5 w-48 mt-1" />
        ) : description ? (
          <p className="text-gray-600 mt-1 text-sm md:text-base">{description}</p>
        ) : null}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
