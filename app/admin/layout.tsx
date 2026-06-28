// Server component — route segment config is respected here.
export const dynamic = "force-dynamic";

import AdminLayoutClient from "./layout-client";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
