import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { user as userTable } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { claimUpload, deleteUploadedFile } from "@/lib/uploads-service";
import { requireApiSession } from "@/lib/api-auth";

// Deliberately bypasses authClient.updateUser({ image }) for this one field:
// that client call is scoped to "my own row" (fine), but it will happily
// persist *any* string the client sends, including another user's already-
// uploaded avatar URL or an arbitrary external URL. This route is the only
// path allowed to set `image`, and it requires the URL to be one this same
// user uploaded under the "avatar" category.
export async function POST(req: Request) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const u = auth.user;

  const { url } = (await req.json()) as { url?: unknown };
  if (typeof url !== "string" || !url) {
    return NextResponse.json({ error: "الرابط مفقود" }, { status: 400 });
  }

  const owns = await claimUpload(u.id, url, "avatar");
  if (!owns) {
    return NextResponse.json({ error: "لا يمكن استخدام هذا الملف كصورة شخصية" }, { status: 403 });
  }

  const [existing] = await db.select({ image: userTable.image }).from(userTable).where(eq(userTable.id, u.id));

  await db.update(userTable).set({ image: url, updatedAt: new Date() }).where(eq(userTable.id, u.id));

  if (existing?.image && existing.image !== url) {
    deleteUploadedFile(existing.image);
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;
  const u = auth.user;

  const [existing] = await db.select({ image: userTable.image }).from(userTable).where(eq(userTable.id, u.id));

  await db.update(userTable).set({ image: null, updatedAt: new Date() }).where(eq(userTable.id, u.id));

  if (existing?.image) {
    deleteUploadedFile(existing.image);
  }

  return NextResponse.json({ ok: true });
}
