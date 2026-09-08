import { requireRole } from "@/lib/require-role";
import AdminLayoutClient from "./layout-client";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("admin");
  return <AdminLayoutClient user={user}>{children}</AdminLayoutClient>;
}
