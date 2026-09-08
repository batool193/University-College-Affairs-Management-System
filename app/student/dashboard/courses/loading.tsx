import { Skeleton } from "@/components/ui/skeleton";

// Shown instantly while the Server Component above fetches the student's
// courses — keeps the route's own layout/nav visible immediately instead of
// a blank screen, and matches the final grid shape to avoid a layout jump.
export default function Loading() {
  return (
    <div dir="rtl" className="space-y-6 text-right">
      <div className="space-y-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-40 rounded-lg" />
        ))}
      </div>
    </div>
  );
}
