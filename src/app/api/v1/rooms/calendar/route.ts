import { NextRequest } from "next/server";
import { and, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { roomBlackoutDates, roomBookingSlots, roomBookings, rooms, requests, buildings } from "@/db/schema";
import { handleError, ok } from "@/lib/http";

// GET /api/v1/rooms/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD&roomId=&buildingId=
// Mengembalikan seluruh jadwal (slot HELD + booking APPROVED) untuk tampilan kalender.
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const from = sp.get("from");
    const to = sp.get("to");
    const roomId = sp.get("roomId");
    const buildingId = sp.get("buildingId");
    if (!from || !to) return ok({ events: [], rooms: [] });

    const conds = [
      gte(roomBookingSlots.startAt, new Date(`${from}T00:00:00+07:00`)),
      lte(roomBookingSlots.startAt, new Date(`${to}T23:59:59+07:00`)),
      eq(roomBookingSlots.status, "HELD"), // hanya slot aktif (booking belum dilepas)
    ];
    if (roomId) conds.push(eq(roomBookingSlots.roomId, roomId));

    const events = await db
      .select({
        slotId: roomBookingSlots.id,
        bookingId: roomBookings.id,
        roomId: rooms.id,
        roomName: rooms.name,
        roomCode: rooms.code,
        buildingName: buildings.name,
        startAt: roomBookingSlots.startAt,
        endAt: roomBookingSlots.endAt,
        bookingStatus: roomBookings.status,
        requestId: requests.id,
        requestNumber: requests.requestNumber,
        title: requests.title,
        applicantName: requests.applicantName,
      })
      .from(roomBookingSlots)
      .innerJoin(roomBookings, eq(roomBookingSlots.bookingId, roomBookings.id))
      .innerJoin(rooms, eq(roomBookingSlots.roomId, rooms.id))
      .innerJoin(buildings, eq(rooms.buildingId, buildings.id))
      .innerJoin(requests, eq(roomBookings.requestId, requests.id))
      .where(and(...conds))
      .orderBy(roomBookingSlots.startAt);

    const blackouts = await db
      .select()
      .from(roomBlackoutDates)
      .where(and(gte(roomBlackoutDates.endDate, from), lte(roomBlackoutDates.startDate, to)));

    const roomList = await db
      .select({ id: rooms.id, name: rooms.name, code: rooms.code, buildingName: buildings.name, capacity: rooms.capacity, status: rooms.status })
      .from(rooms)
      .innerJoin(buildings, eq(rooms.buildingId, buildings.id))
      .where(buildingId ? eq(rooms.buildingId, buildingId) : undefined);

    return ok({ events, blackouts, rooms: roomList });
  } catch (e) {
    return handleError(e);
  }
}
