import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { err, handleError, ok, requireUser } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const [n] = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.id, id), eq(notifications.userId, auth.user.id)))
      .limit(1);
    if (!n) return err("Notifikasi tidak ditemukan", 404);
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id));
    return ok({ message: "Ditandai dibaca" });
  } catch (e) {
    return handleError(e);
  }
}
