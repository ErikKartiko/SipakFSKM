import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { roomBookings, roomBookingSlots } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const [b] = await db.select().from(roomBookings).where(eq(roomBookings.id, id)).limit(1);
    if (!b) return err("Booking tidak ditemukan", 404);
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    if (b.createdBy !== user.id && !isAdmin) return err("Tidak berhak membatalkan booking ini", 403);
    if (b.status === "CANCELLED" || b.status === "REJECTED") return err("Booking sudah tidak aktif", 409);
    await db.transaction(async (tx) => {
      await tx.update(roomBookings).set({ status: "CANCELLED", updatedAt: new Date() }).where(eq(roomBookings.id, id));
      await tx.update(roomBookingSlots).set({ status: "RELEASED" }).where(eq(roomBookingSlots.bookingId, id));
    });
    await audit(user, "BOOKING_CANCEL", "booking", id, { requestId: b.requestId });
    return ok({ message: "Peminjaman dibatalkan dan slot dilepaskan" });
  } catch (e) {
    return handleError(e);
  }
}
