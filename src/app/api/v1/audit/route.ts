import { NextRequest } from "next/server";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { handleError, ok, parsePagination, requireRoles } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles(["SUPER_ADMIN"]);
    if ("status" in auth) return auth;
    const sp = req.nextUrl.searchParams;
    const { page, pageSize, offset } = parsePagination(sp);
    const q = sp.get("q")?.trim();
    const action = sp.get("action");
    const conds = [];
    if (q)
      conds.push(
        or(ilike(activityLogs.action, `%${q}%`), ilike(activityLogs.actorEmail, `%${q}%`))!,
      );
    if (action) conds.push(eq(activityLogs.action, action));
    const rows = await db
      .select()
      .from(activityLogs)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(activityLogs.createdAt))
      .limit(pageSize)
      .offset(offset);
    const [c] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(activityLogs)
      .where(conds.length ? and(...conds) : undefined);
    return ok({ items: rows, total: c?.c ?? 0, page, pageSize });
  } catch (e) {
    return handleError(e);
  }
}
