import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { approvals, requestComments } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { err, handleError, ok, requireUser } from "@/lib/http";
import { canAccessRequest } from "@/lib/request-service";
import { sql } from "drizzle-orm";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const allowed = await canAccessRequest(auth.user, id, ADMIN_ROLES);
    if (!allowed) return err("Tidak berhak", 403);
    const timeline = await db
      .select({
        approval: approvals,
        actorName: sql<string>`u.full_name`,
        actorEmail: sql<string>`u.email`,
      })
      .from(approvals)
      .innerJoin(sql`users u`, sql`u.id = ${approvals.actorId}`)
      .where(eq(approvals.requestId, id))
      .orderBy(approvals.createdAt);
    const comments = await db.select().from(requestComments).where(eq(requestComments.requestId, id)).orderBy(requestComments.createdAt);
    return ok({ timeline, comments });
  } catch (e) {
    return handleError(e);
  }
}
