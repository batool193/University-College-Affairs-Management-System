import { requireRole } from "@/lib/require-role";
import AssistantLayoutClient from "./layout-client";

export default async function AssistantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("assistant");
  return <AssistantLayoutClient user={user}>{children}</AssistantLayoutClient>;
}
