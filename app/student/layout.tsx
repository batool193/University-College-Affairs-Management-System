// Server component — route segment config is respected here.
export const dynamic = "force-dynamic";

import StudentLayoutClient from "./layout-client";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <StudentLayoutClient>{children}</StudentLayoutClient>;
}
