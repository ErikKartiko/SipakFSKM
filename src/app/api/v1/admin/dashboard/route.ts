import { NextRequest } from "next/server";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { requests, roomBookings, rooms, internalTasks, budgets, activityLogs } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { handleError, ok, requireRoles } from "@/lib/http";

export async function GET(_req: NextRequest) {
  try {
    const auth = await requireRoles(ADMIN_ROLES as never);
    if ("status" in auth) return auth;

    const [counts] = await db
      .select({
        total: sql<number>`count(*)::int`,
        menunggu: sql<number>`count(*) FILTER (WHERE ${requests.status} IN ('SUBMITTED','ADMIN_REVIEW'))::int`,
        revisi: sql<number>`count(*) FILTER (WHERE ${requests.status} = 'REVISION_REQUIRED')::int`,
        disetujui: sql<number>`count(*) FILTER (WHERE ${requests.status} IN ('APPROVED','READY','IN_PROGRESS'))::int`,
        ditolak: sql<number>`count(*) FILTER (WHERE ${requests.status} = 'REJECTED')::int`,
        selesai: sql<number>`count(*) FILTER (WHERE ${requests.status} IN ('COMPLETED','CLOSED'))::int`,
        hariIni: sql<number>`count(*) FILTER (WHERE ${requests.submittedAt}::date = CURRENT_DATE)::int`,
      })
      .from(requests);

    const perBulan = await db.execute(sql`
      SELECT to_char(date_trunc('month', created_at AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM') AS bulan,
             count(*)::int AS total
      FROM requests
      WHERE created_at >= (CURRENT_DATE - interval '12 months')
      GROUP BY 1 ORDER BY 1
    `);

    const perJenis = await db.execute(sql`
      SELECT type AS jenis, count(*)::int AS total FROM requests GROUP BY 1 ORDER BY 2 DESC
    `);

    const perStatus = await db.execute(sql`
      SELECT status, count(*)::int AS total FROM requests GROUP BY 1 ORDER BY 2 DESC
    `);

    const topRooms = await db.execute(sql`
      SELECT r.name AS ruangan, count(*)::int AS total
      FROM room_bookings rb JOIN rooms r ON r.id = rb.room_id
      GROUP BY 1 ORDER BY 2 DESC LIMIT 8
    `);

    const [taskCounts] = await db
      .select({
        pending: sql<number>`count(*) FILTER (WHERE ${internalTasks.status} = 'PENDING')::int`,
        berjalan: sql<number>`count(*) FILTER (WHERE ${internalTasks.status} = 'IN_PROGRESS')::int`,
        selesai: sql<number>`count(*) FILTER (WHERE ${internalTasks.status} = 'COMPLETED')::int`,
      })
      .from(internalTasks);

    const [budget] = await db
      .select({
        totalEstimasi: sql<string>`COALESCE(sum(estimated_amount),0)::text`,
        totalDiajukan: sql<string>`COALESCE(sum(requested_amount),0)::text`,
        totalDisetujui: sql<string>`COALESCE(sum(approved_amount),0)::text`,
      })
      .from(budgets);

    const recent = await db
      .select({
        id: requests.id,
        requestNumber: requests.requestNumber,
        title: requests.title,
        status: requests.status,
        applicantName: requests.applicantName,
        updatedAt: requests.updatedAt,
      })
      .from(requests)
      .orderBy(sql`${requests.updatedAt} DESC`)
      .limit(10);

    const logs = await db.select().from(activityLogs).orderBy(sql`${activityLogs.createdAt} DESC`).limit(15);

    const roomsCount = await db.select({ c: sql<number>`count(*)::int` }).from(rooms);
    const bookingsAktif = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(roomBookings)
      .where(eq(roomBookings.status, "PENDING"));

    void gte;
    return ok({
      counts,
      perBulan: perBulan.rows,
      perJenis: perJenis.rows,
      perStatus: perStatus.rows,
      topRooms: topRooms.rows,
      tasks: taskCounts,
      budget,
      recent,
      logs,
      roomsTotal: roomsCount[0]?.c ?? 0,
      bookingsPending: bookingsAktif[0]?.c ?? 0,
    });
  } catch (e) {
    return handleError(e);
  }
}
