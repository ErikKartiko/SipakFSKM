import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";
import { canTransition } from "@/lib/workflow";
import { logApproval } from "@/lib/request-service";
import { notifyUser } from "@/lib/notify";
import type { RequestStatus } from "@/lib/constants";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const [req] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
    if (!req) return err("Pengajuan tidak ditemukan", 404);
    if (req.createdBy !== user.id) return err("Hanya pemilik yang dapat mengirim pengajuan", 403);
    const from = req.status as RequestStatus;
    if (!canTransition(from, "SUBMITTED")) return err(`Status ${from} tidak dapat dikirim`, 409);
    await db.transaction(async (tx) => {
      await tx
        .update(requests)
        .set({ status: "SUBMITTED", isDraft: false, submittedAt: new Date(), updatedAt: new Date() })
        .where(eq(requests.id, id));
      await logApproval(tx, {
        requestId: id,
        actorId: user.id,
        action: "SUBMIT",
        fromStatus: from,
        toStatus: "SUBMITTED",
      });
    });
    await audit(user, "REQUEST_SUBMIT", "request", id, { number: req.requestNumber });
    await notifyUser(user.id, {
      title: "Pengajuan dikirim",
      message: `${req.requestNumber} telah dikirim dan menunggu verifikasi admin.`,
      link: `/pengajuan/${id}`,
      type: "SUCCESS",
    });
    return ok({ message: "Pengajuan berhasil dikirim", requestNumber: req.requestNumber });
  } catch (e) {
    return handleError(e);
  }
}
