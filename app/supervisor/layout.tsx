// Server component — route segment config is respected here.
export const dynamic = "force-dynamic";

import SupervisorLayoutClient from "./layout-client";

export default function SupervisorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SupervisorLayoutClient>{children}</SupervisorLayoutClient>;
}
