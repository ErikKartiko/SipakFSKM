import { NextRequest } from "next/server";
import { and, desc, eq, gte, ilike, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { activities, requests, users } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
const LEADERSHIP = ["LEADERSHIP", "SUPER_ADMIN"];
import { handleError, ok, parsePagination, requireRoles } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles([...ADMIN_ROLES, ...LEADERSHIP] as never);
    if ("status" in auth) return auth;
    const sp = req.nextUrl.searchParams;
    const { page, pageSize, offset } = parsePagination(sp);
    const from = sp.get("from");
    const to = sp.get("to");
    const status = sp.get("status");
    const type = sp.get("type");
    const q = sp.get("q")?.trim();

    const conds = [];
    if (from) conds.push(gte(requests.createdAt, new Date(`${from}T00:00:00+07:00`)));
    if (to) conds.push(lte(requests.createdAt, new Date(`${to}T23:59:59+07:00`)));
    if (status) conds.push(eq(requests.status, status as never));
    if (type) conds.push(eq(requests.type, type as never));
    if (q)
      conds.push(
        or(ilike(requests.requestNumber, `%${q}%`), ilike(requests.title, `%${q}%`), ilike(requests.applicantName, `%${q}%`))!,
      );

    const rows = await db
      .select({
        id: requests.id,
        requestNumber: requests.requestNumber,
        type: requests.type,
        status: requests.status,
        title: requests.title,
        applicantName: requests.applicantName,
        applicantProdi: requests.applicantProdi,
        applicantUnit: requests.applicantUnit,
        activityType: activities.activityType,
        organizer: activities.organizer,
        scheduleDate: activities.scheduleDate,
        startTime: activities.startTime,
        endTime: activities.endTime,
        participantCount: activities.participantCount,
        speakerName: activities.speakerName,
        createdAt: requests.createdAt,
        submittedAt: requests.submittedAt,
        creatorName: users.fullName,
      })
      .from(requests)
      .leftJoin(activities, eq(activities.requestId, requests.id))
      .leftJoin(users, eq(requests.createdBy, users.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(requests.createdAt))
      .limit(pageSize)
      .offset(offset);

    const [c] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(requests)
      .where(conds.length ? and(...conds) : undefined);

    return ok({ items: rows, total: c?.c ?? 0, page, pageSize });
  } catch (e) {
    return handleError(e);
  }
}
