import { NextRequest } from "next/server";
import { and, eq, gt, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { roomBlackoutDates, roomBookingSlots, roomBookings, rooms } from "@/db/schema";
import { handleError, ok } from "@/lib/http";
import { jakartaToUTC } from "@/lib/utils";

// GET /api/v1/rooms/availability?roomId=..&date=YYYY-MM-DD&start=HH:mm&end=HH:mm
// atau tanpa parameter untuk semua ruangan pada rentang tanggal.
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const roomId = sp.get("roomId");
    const date = sp.get("date");
    const start = sp.get("start");
    const end = sp.get("end");
    const from = sp.get("from"); // YYYY-MM-DD
    const to = sp.get("to"); // YYYY-MM-DD

    let startAt: Date | null = null;
    let endAt: Date | null = null;
    if (date && start && end) {
      if (start >= end) return ok({ available: false, reason: "Jam selesai harus lebih besar dari jam mulai" });
      startAt = jakartaToUTC(date, start);
      endAt = jakartaToUTC(date, end);
    }

    const roomRows = await db.select().from(rooms).where(roomId ? eq(rooms.id, roomId) : undefined);
    const result: Array<{
      roomId: string;
      code: string;
      name: string;
      capacity: number;
      status: string;
      available: boolean;
      conflicts: Array<{ requestNumber: string | null; startAt: Date; endAt: Date; bookingStatus: string }>;
      blackedOut: boolean;
    }> = [];

    for (const room of roomRows) {
      let conflicts: Array<{ requestNumber: string | null; startAt: Date; endAt: Date; bookingStatus: string }> = [];
      let blackedOut = false;
      if (startAt && endAt) {
        const rows = await db
          .select({
            requestNumber: sql<string | null>`r.request_number`,
            startAt: roomBookingSlots.startAt,
            endAt: roomBookingSlots.endAt,
            bookingStatus: roomBookings.status,
          })
          .from(roomBookingSlots)
          .innerJoin(roomBookings, eq(roomBookingSlots.bookingId, roomBookings.id))
          .leftJoin(sql`requests r`, sql`r.id = ${roomBookings.requestId}`)
          .where(
            and(
              eq(roomBookingSlots.roomId, room.id),
              eq(roomBookingSlots.status, "HELD"),
              lt(roomBookingSlots.startAt, endAt),
              gt(roomBookingSlots.endAt, startAt),
            ),
          );
        conflicts = rows.map((r) => ({
          requestNumber: r.requestNumber,
          startAt: r.startAt,
          endAt: r.endAt,
          bookingStatus: r.bookingStatus,
        }));
      }
      if (date) {
        const bl = await db
          .select()
          .from(roomBlackoutDates)
          .where(
            and(
              or(eq(roomBlackoutDates.roomId, room.id), sql`${roomBlackoutDates.roomId} IS NULL`),
              lt(roomBlackoutDates.startDate, sql`${date}::date + 1`),
              gt(roomBlackoutDates.endDate, sql`${date}::date - 1`),
            ),
          )
          .limit(1);
        blackedOut = bl.length > 0;
      }
      result.push({
        roomId: room.id,
        code: room.code,
        name: room.name,
        capacity: room.capacity,
        status: room.status,
        available: room.status === "ACTIVE" && !blackedOut && conflicts.length === 0,
        conflicts,
        blackedOut,
      });
    }
    void from;
    void to;
    return ok({ items: result });
  } catch (e) {
    return handleError(e);
  }
}
