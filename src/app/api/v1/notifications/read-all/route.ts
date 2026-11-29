import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { handleError, ok, requireUser } from "@/lib/http";

export async function POST() {
  try {
    const auth = await requireUser();
    if ("status" in auth) return auth;
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, auth.user.id), eq(notifications.isRead, false)));
    return ok({ message: "Semua notifikasi ditandai dibaca" });
  } catch (e) {
    return handleError(e);
  }
}
