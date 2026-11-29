import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { roomBookings, rooms } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const [row] = await db
      .select({ booking: roomBookings, roomName: rooms.name, roomCode: rooms.code })
      .from(roomBookings)
      .innerJoin(rooms, eq(roomBookings.roomId, rooms.id))
      .where(eq(roomBookings.id, id))
      .limit(1);
    if (!row) return err("Booking tidak ditemukan", 404);
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    if (row.booking.createdBy !== user.id && !isAdmin) return err("Tidak berhak", 403);
    return ok({ item: row });
  } catch (e) {
    return handleError(e);
  }
}

// PUT: admin mengubah status booking (approve/reject) — slot dilepas saat REJECTED
export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    if (!isAdmin) return err("Hanya admin yang dapat mengubah status peminjaman", 403);
    const body = await req.json();
    const status = body.status;
    if (!["APPROVED", "REJECTED", "CANCELLED", "PENDING"].includes(status))
      return err("Status tidak valid", 422);
    const [b] = await db.select().from(roomBookings).where(eq(roomBookings.id, id)).limit(1);
    if (!b) return err("Booking tidak ditemukan", 404);
    await db.transaction(async (tx) => {
      await tx.update(roomBookings).set({ status, updatedAt: new Date() }).where(eq(roomBookings.id, id));
      if (status === "REJECTED" || status === "CANCELLED") {
        const { roomBookingSlots } = await import("@/db/schema");
        await tx
          .update(roomBookingSlots)
          .set({ status: "RELEASED" })
          .where(eq(roomBookingSlots.bookingId, id));
      }
    });
    await audit(user, `BOOKING_${status}`, "booking", id, { requestId: b.requestId });
    return ok({ message: `Status peminjaman diubah menjadi ${status}` });
  } catch (e) {
    return handleError(e);
  }
}
