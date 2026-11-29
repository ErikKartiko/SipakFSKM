import { NextRequest } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { handleError, ok, parsePagination, requireUser } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const sp = req.nextUrl.searchParams;
    const { page, pageSize, offset } = parsePagination(sp);
    const onlyUnread = sp.get("unread") === "1";
    const conds = [eq(notifications.userId, user.id)];
    if (onlyUnread) conds.push(eq(notifications.isRead, false));
    const rows = await db
      .select()
      .from(notifications)
      .where(and(...conds))
      .orderBy(desc(notifications.createdAt))
      .limit(pageSize)
      .offset(offset);
    const [c] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(...conds));
    const [u] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false)));
    return ok({ items: rows, total: c?.c ?? 0, unread: u?.c ?? 0, page, pageSize });
  } catch (e) {
    return handleError(e);
  }
}
