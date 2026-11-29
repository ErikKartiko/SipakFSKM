import { NextRequest } from "next/server";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { activities, notifications, requests, roomBookings, rooms, activityLogs } from "@/db/schema";
import { handleError, ok, requireUser } from "@/lib/http";

export async function GET(_req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const mine = eq(requests.createdBy, user.id);

    const [counts] = await db
      .select({
        total: sql<number>`count(*)::int`,
        menunggu: sql<number>`count(*) FILTER (WHERE ${requests.status} IN ('SUBMITTED','ADMIN_REVIEW','WAITING_BUDGET','WAITING_ROOM'))::int`,
        disetujui: sql<number>`count(*) FILTER (WHERE ${requests.status} IN ('APPROVED','READY','IN_PROGRESS'))::int`,
        revisi: sql<number>`count(*) FILTER (WHERE ${requests.status} = 'REVISION_REQUIRED')::int`,
        ditolak: sql<number>`count(*) FILTER (WHERE ${requests.status} IN ('REJECTED','CANCELLED'))::int`,
        draft: sql<number>`count(*) FILTER (WHERE ${requests.status} = 'DRAFT')::int`,
        selesai: sql<number>`count(*) FILTER (WHERE ${requests.status} IN ('COMPLETED','CLOSED'))::int`,
      })
      .from(requests)
      .where(mine);

    const upcoming = await db
      .select({
        id: requests.id,
        requestNumber: requests.requestNumber,
        title: requests.title,
        status: requests.status,
        type: requests.type,
        date: activities.scheduleDate,
        start: activities.startTime,
        end: activities.endTime,
        roomName: rooms.name,
      })
      .from(requests)
      .leftJoin(activities, eq(activities.requestId, requests.id))
      .leftJoin(roomBookings, eq(roomBookings.requestId, requests.id))
      .leftJoin(rooms, eq(roomBookings.roomId, rooms.id))
      .where(
        and(
          mine,
          inArray(requests.status, ["APPROVED", "READY", "IN_PROGRESS", "SUBMITTED", "ADMIN_REVIEW", "VERIFIED"] as never),
          gte(activities.scheduleDate, sql`CURRENT_DATE`),
        ),
      )
      .orderBy(activities.scheduleDate, activities.startTime)
      .limit(10);

    const notifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(8);

    const [unread] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false)));

    const logs = await db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.actorId, user.id))
      .orderBy(desc(activityLogs.createdAt))
      .limit(10);

    return ok({ counts: counts ?? {}, upcoming, notifications: notifs, unread: unread?.c ?? 0, logs });
  } catch (e) {
    return handleError(e);
  }
}
