import { requireRole } from "@/lib/require-role";
import SupervisorLayoutClient from "./layout-client";

export default async function SupervisorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("supervisor");
  return <SupervisorLayoutClient user={user}>{children}</SupervisorLayoutClient>;
}
