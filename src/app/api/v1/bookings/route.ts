import { NextRequest } from "next/server";
import { and, desc, eq, gt, lt, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { requests, roomBookingSlots, roomBookings, rooms } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";
import { jakartaToUTC } from "@/lib/utils";
import { z } from "zod";

const bookingSchema = z.object({
  requestId: z.string().uuid(),
  roomId: z.string().uuid(),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  purpose: z.string().max(500).optional(),
  facilityNeeds: z.string().max(500).optional(),
  participantCount: z.coerce.number().int().min(1).optional(),
});

// GET: daftar booking (milik sendiri, atau semua untuk admin)
export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    const sp = req.nextUrl.searchParams;
    const roomId = sp.get("roomId");
    const conds = [];
    if (!isAdmin) conds.push(eq(roomBookings.createdBy, user.id));
    if (roomId) conds.push(eq(roomBookings.roomId, roomId));
    const rows = await db
      .select({
        booking: roomBookings,
        roomName: rooms.name,
        roomCode: rooms.code,
        buildingName: sql<string>`b.name`,
        requestNumber: requests.requestNumber,
        requestTitle: requests.title,
      })
      .from(roomBookings)
      .innerJoin(rooms, eq(roomBookings.roomId, rooms.id))
      .innerJoin(sql`buildings b`, sql`b.id = ${rooms.buildingId}`)
      .innerJoin(requests, eq(roomBookings.requestId, requests.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(roomBookings.createdAt));
    return ok({ items: rows });
  } catch (e) {
    return handleError(e);
  }
}

// POST: tambah booking ke request yang sudah ada — dalam transaksi; slot ditahan (HELD)
// dan dijaga oleh exclusion constraint sehingga dua transaksi simultan tidak bisa bentrok.
export async function POST(req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const body = bookingSchema.parse(await req.json());
    if (body.startTime >= body.endTime) return err("Jam selesai harus lebih besar dari jam mulai", 422);

    const result = await db.transaction(async (tx) => {
      const [reqRow] = await tx.select().from(requests).where(eq(requests.id, body.requestId)).limit(1).for("update");
      if (!reqRow) throw new Error("Pengajuan tidak ditemukan");
      const isOwner = reqRow.createdBy === user.id;
      const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
      if (!isOwner && !isAdmin) throw new Error("Tidak berhak menambah peminjaman pada pengajuan ini");
      if (!isAdmin && !["DRAFT", "REVISION_REQUIRED", "SUBMITTED", "ADMIN_REVIEW"].includes(reqRow.status))
        throw new Error(`Pengajuan berstatus ${reqRow.status} tidak dapat ditambah peminjaman`);

      const [room] = await tx.select().from(rooms).where(eq(rooms.id, body.roomId)).limit(1).for("update");
      if (!room) throw new Error("Ruangan tidak ditemukan");
      if (room.status !== "ACTIVE") throw new Error(`Ruangan "${room.name}" tidak dapat dipinjam saat ini`);
      const pc = body.participantCount ?? reqRow.participantCount ?? 0;
      if (pc > room.capacity)
        throw new Error(`Kapasitas ruangan "${room.name}" (${room.capacity}) tidak mencukupi untuk ${pc} peserta`);

      const startAt = jakartaToUTC(body.bookingDate, body.startTime);
      const endAt = jakartaToUTC(body.bookingDate, body.endTime);
      const overlap = await tx
        .select({ id: roomBookingSlots.id })
        .from(roomBookingSlots)
        .innerJoin(roomBookings, eq(roomBookingSlots.bookingId, roomBookings.id))
        .where(
          and(
            eq(roomBookingSlots.roomId, body.roomId),
            eq(roomBookingSlots.status, "HELD"),
            ne(roomBookings.status, "REJECTED"),
            ne(roomBookings.status, "CANCELLED"),
            lt(roomBookingSlots.startAt, endAt),
            gt(roomBookingSlots.endAt, startAt),
          ),
        )
        .limit(1);
      if (overlap.length)
        throw new Error(`Bentrok jadwal: ruangan "${room.name}" sudah dipesan pada ${body.bookingDate} ${body.startTime}-${body.endTime}`);

      const [booking] = await tx
        .insert(roomBookings)
        .values({
          requestId: body.requestId,
          roomId: body.roomId,
          bookingDate: body.bookingDate,
          startTime: body.startTime,
          endTime: body.endTime,
          purpose: body.purpose ?? null,
          facilityNeeds: body.facilityNeeds ?? null,
          participantCount: pc || null,
          status: "PENDING",
          createdBy: user.id,
        })
        .returning();
      await tx.insert(roomBookingSlots).values({
        bookingId: booking.id,
        roomId: body.roomId,
        startAt,
        endAt,
        status: "HELD",
      });
      return booking;
    });

    await audit(user, "BOOKING_CREATE", "booking", result.id, body);
    return ok({ item: result }, 201);
  } catch (e) {
    return handleError(e);
  }
}
