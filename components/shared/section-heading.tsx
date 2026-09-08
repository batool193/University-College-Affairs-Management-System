import { cn } from "@/lib/utils";

/** Centered section title + optional subtitle, reused across the landing page sections. */
export function SectionHeading({
  title,
  description,
  light,
  className,
}: {
  title: string;
  description?: string;
  light?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("text-center mb-12", className)}>
      <h2 className={cn("text-3xl font-bold mb-3", light ? "text-white" : "text-brand-navy")}>
        {title}
      </h2>
      {description && (
        <p className={cn("max-w-2xl mx-auto", light ? "text-white/80" : "text-gray-600")}>
          {description}
        </p>
      )}
    </div>
  );
}
