// Server component — route segment config is respected here.
export const dynamic = "force-dynamic";

import AssistantLayoutClient from "./layout-client";

export default function AssistantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AssistantLayoutClient>{children}</AssistantLayoutClient>;
}
