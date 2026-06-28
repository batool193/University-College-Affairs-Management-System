// Server component — route segment config is respected here.
export const dynamic = "force-dynamic";

import TeacherLayoutClient from "./layout-client";

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <TeacherLayoutClient>{children}</TeacherLayoutClient>;
}
