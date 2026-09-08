import { requireRole } from "@/lib/require-role";
import StudentLayoutClient from "./layout-client";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("student");
  return <StudentLayoutClient user={user}>{children}</StudentLayoutClient>;
}
