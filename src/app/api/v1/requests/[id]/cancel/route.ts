import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { requests, roomBookings } from "@/db/schema";
import { ADMIN_ROLES, type RequestStatus } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";
import { canTransition } from "@/lib/workflow";
import { logApproval, releaseSlots } from "@/lib/request-service";
import { notifyUser } from "@/lib/notify";
import { z } from "zod";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({ reason: z.string().min(3, "Alasan pembatalan wajib diisi").max(1000) });

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const body = schema.parse(await req.json().catch(() => ({ reason: "Dibatalkan oleh pengguna" })));
    const [reqRow] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
    if (!reqRow) return err("Pengajuan tidak ditemukan", 404);
    const isOwner = reqRow.createdBy === user.id;
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    if (!isOwner && !isAdmin) return err("Tidak berhak membatalkan pengajuan ini", 403);
    const from = reqRow.status as RequestStatus;
    if (!canTransition(from, "CANCELLED")) return err(`Status ${from} tidak dapat dibatalkan`, 409);
    await db.transaction(async (tx) => {
      await tx
        .update(requests)
        .set({
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancelReason: body.reason,
          updatedAt: new Date(),
        })
        .where(eq(requests.id, id));
      await tx
        .update(roomBookings)
        .set({ status: "CANCELLED", updatedAt: new Date() })
        .where(eq(roomBookings.requestId, id));
      await logApproval(tx, {
        requestId: id,
        actorId: user.id,
        action: "CANCEL",
        note: body.reason,
        fromStatus: from,
        toStatus: "CANCELLED",
      });
    });
    // lepas slot dengan aman setelah transaksi utama selesai
    await releaseSlots(id);
    await audit(user, "REQUEST_CANCEL", "request", id, { number: reqRow.requestNumber, reason: body.reason });
    if (!isOwner) {
      await notifyUser(reqRow.createdBy, {
        title: "Pengajuan Anda dibatalkan",
        message: `${reqRow.requestNumber} dibatalkan oleh admin. Alasan: ${body.reason}`,
        link: `/pengajuan/${id}`,
        type: "WARNING",
      });
    }
    return ok({ message: "Pengajuan dibatalkan dan slot ruangan dilepaskan" });
  } catch (e) {
    return handleError(e);
  }
}
