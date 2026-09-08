import { requireRole } from "@/lib/require-role";
import TeacherLayoutClient from "./layout-client";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("teacher");
  return <TeacherLayoutClient user={user}>{children}</TeacherLayoutClient>;
}
