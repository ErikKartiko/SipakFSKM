import { NextRequest } from "next/server";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { roomBookings, rooms, buildings, requests } from "@/db/schema";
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
    const roomId = sp.get("roomId");
    const status = sp.get("status");

    const conds = [];
    if (from) conds.push(gte(roomBookings.bookingDate, from));
    if (to) conds.push(lte(roomBookings.bookingDate, to));
    if (roomId) conds.push(eq(roomBookings.roomId, roomId));
    if (status) conds.push(eq(roomBookings.status, status as never));

    const rows = await db
      .select({
        booking: roomBookings,
        roomName: rooms.name,
        roomCode: rooms.code,
        capacity: rooms.capacity,
        buildingName: buildings.name,
        requestNumber: requests.requestNumber,
        requestTitle: requests.title,
        applicantName: requests.applicantName,
      })
      .from(roomBookings)
      .innerJoin(rooms, eq(roomBookings.roomId, rooms.id))
      .innerJoin(buildings, eq(rooms.buildingId, buildings.id))
      .innerJoin(requests, eq(roomBookings.requestId, requests.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(roomBookings.bookingDate), desc(roomBookings.startTime))
      .limit(pageSize)
      .offset(offset);

    const [c] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(roomBookings)
      .where(conds.length ? and(...conds) : undefined);

    const perRoom = await db.execute(sql`
      SELECT r.name AS ruangan, b.name AS gedung, count(*)::int AS total,
             count(*) FILTER (WHERE rb.status = 'APPROVED')::int AS disetujui,
             count(*) FILTER (WHERE rb.status = 'PENDING')::int AS menunggu
      FROM room_bookings rb
      JOIN rooms r ON r.id = rb.room_id
      JOIN buildings b ON b.id = r.building_id
      GROUP BY 1,2 ORDER BY 3 DESC
    `);

    return ok({ items: rows, total: c?.c ?? 0, page, pageSize, perRoom: perRoom.rows });
  } catch (e) {
    return handleError(e);
  }
}
