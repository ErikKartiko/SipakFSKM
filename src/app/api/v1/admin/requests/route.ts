import { NextRequest } from "next/server";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { requests, users, roles, userRoles, roomBookings, rooms } from "@/db/schema";
import { ADMIN_ROLES, type RequestStatus, type RequestType } from "@/lib/constants";
import { handleError, ok, parsePagination, requireRoles } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles(ADMIN_ROLES as never);
    if ("status" in auth) return auth;
    const sp = req.nextUrl.searchParams;
    const { page, pageSize, offset } = parsePagination(sp);
    const status = sp.get("status");
    const type = sp.get("type");
    const q = sp.get("q")?.trim();
    const queue = sp.get("queue"); // menunggu = SUBMITTED/ADMIN_REVIEW/REVISION_REQUIRED
    const conditions = [];
    if (status) conditions.push(eq(requests.status, status as RequestStatus));
    if (queue === "menunggu")
      conditions.push(inArray(requests.status, ["SUBMITTED", "ADMIN_REVIEW", "REVISION_REQUIRED"] as never));
    if (type) conditions.push(eq(requests.type, type as RequestType));
    if (q)
      conditions.push(
        or(
          ilike(requests.requestNumber, `%${q}%`),
          ilike(requests.title, `%${q}%`),
          ilike(requests.applicantName, `%${q}%`),
        )!,
      );
    const rows = await db
      .select({
        id: requests.id,
        requestNumber: requests.requestNumber,
        type: requests.type,
        status: requests.status,
        title: requests.title,
        applicantName: requests.applicantName,
        participantCount: requests.participantCount,
        isDraft: requests.isDraft,
        createdAt: requests.createdAt,
        submittedAt: requests.submittedAt,
        updatedAt: requests.updatedAt,
        creatorName: users.fullName,
        creatorEmail: users.email,
      })
      .from(requests)
      .leftJoin(users, eq(requests.createdBy, users.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(requests.updatedAt))
      .limit(pageSize)
      .offset(offset);
    const [countRow] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(requests)
      .where(conditions.length ? and(...conditions) : undefined);
    const ids = rows.map((r) => r.id);
    let roomInfo: Record<string, string[]> = {};
    if (ids.length) {
      const bs = await db
        .select({ requestId: roomBookings.requestId, roomName: rooms.name })
        .from(roomBookings)
        .innerJoin(rooms, eq(roomBookings.roomId, rooms.id))
        .where(inArray(roomBookings.requestId, ids));
      for (const b of bs) (roomInfo[b.requestId] ??= []).push(b.roomName);
    }
    return ok({
      items: rows.map((r) => ({ ...r, rooms: roomInfo[r.id] ?? [] })),
      total: countRow?.c ?? 0,
      page,
      pageSize,
    });
  } catch (e) {
    return handleError(e);
  }
}
