import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { requests, roomBookings, budgets } from "@/db/schema";
import { ADMIN_ROLES, type RequestStatus } from "@/lib/constants";
import { audit, err, handleError, ok, requireRoles } from "@/lib/http";
import { adminActionSchema } from "@/lib/validations";
import { canTransition } from "@/lib/workflow";
import { logApproval, releaseSlots } from "@/lib/request-service";
import { notifyUser } from "@/lib/notify";

type Ctx = { params: Promise<{ id: string; action: string }> };

const ACTION_MAP: Record<string, { action: string; to: RequestStatus; allowedFrom: RequestStatus[] }> = {
  verify: { action: "VERIFY", to: "VERIFIED", allowedFrom: ["ADMIN_REVIEW", "SUBMITTED"] },
  review: { action: "REVIEW", to: "ADMIN_REVIEW", allowedFrom: ["SUBMITTED"] },
  revision: { action: "REVISION", to: "REVISION_REQUIRED", allowedFrom: ["SUBMITTED", "ADMIN_REVIEW", "VERIFIED"] },
  approve: { action: "APPROVE", to: "APPROVED", allowedFrom: ["VERIFIED", "ADMIN_REVIEW", "SUBMITTED", "WAITING_BUDGET", "WAITING_ROOM"] },
  reject: { action: "REJECT", to: "REJECTED", allowedFrom: ["SUBMITTED", "ADMIN_REVIEW", "VERIFIED", "WAITING_BUDGET", "WAITING_ROOM"] },
  "waiting-budget": { action: "WAITING_BUDGET", to: "WAITING_BUDGET", allowedFrom: ["ADMIN_REVIEW", "VERIFIED", "SUBMITTED"] },
  "waiting-room": { action: "WAITING_ROOM", to: "WAITING_ROOM", allowedFrom: ["ADMIN_REVIEW", "VERIFIED", "SUBMITTED"] },
  ready: { action: "READY", to: "READY", allowedFrom: ["APPROVED"] },
  "in-progress": { action: "IN_PROGRESS", to: "IN_PROGRESS", allowedFrom: ["APPROVED", "READY"] },
  complete: { action: "COMPLETE", to: "COMPLETED", allowedFrom: ["IN_PROGRESS", "READY", "APPROVED"] },
  "report-pending": { action: "REPORT_PENDING", to: "REPORT_PENDING", allowedFrom: ["COMPLETED", "IN_PROGRESS"] },
  close: { action: "CLOSE", to: "CLOSED", allowedFrom: ["COMPLETED", "REPORT_PENDING"] },
};

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { id, action } = await ctx.params;
    const auth = await requireRoles(ADMIN_ROLES as never);
    if ("status" in auth) return auth;
    const user = auth.user;
    const spec = ACTION_MAP[action];
    if (!spec) return err("Aksi tidak dikenal", 404);
    const body = adminActionSchema.parse(await req.json().catch(() => ({})));

    const [reqRow] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
    if (!reqRow) return err("Pengajuan tidak ditemukan", 404);
    const from = reqRow.status as RequestStatus;
    if (!spec.allowedFrom.includes(from) && !canTransition(from, spec.to))
      return err(`Transisi ${from} -> ${spec.to} tidak diizinkan`, 409);

    // Aturan bisnis saat approve
    if (action === "approve") {
      const bs = await db.select().from(roomBookings).where(eq(roomBookings.requestId, id));
      const pending = bs.filter((b) => b.status === "PENDING");
      // booking yang masih PENDING disetujui bersamaan
      const [budget] = await db.select().from(budgets).where(eq(budgets.requestId, id)).limit(1);
      if (budget && budget.fundStatus === "UNAVAILABLE" && !body.urgentException) {
        return err("Dana belum tersedia. Setujui anggaran terlebih dahulu atau tandai pengecualian dengan alasan.", 409);
      }
      await db.transaction(async (tx) => {
        for (const b of pending) {
          await tx.update(roomBookings).set({ status: "APPROVED", updatedAt: new Date() }).where(eq(roomBookings.id, b.id));
        }
        await tx
          .update(requests)
          .set({
            status: "APPROVED",
            approvedAt: new Date(),
            urgentException: body.urgentException ?? reqRow.urgentException,
            exceptionReason: body.exceptionReason || reqRow.exceptionReason,
            updatedAt: new Date(),
          })
          .where(eq(requests.id, id));
        await logApproval(tx, {
          requestId: id,
          actorId: user.id,
          action: spec.action,
          note: body.note || null,
          fromStatus: from,
          toStatus: spec.to,
        });
      });
    } else if (action === "reject") {
      await db.transaction(async (tx) => {
        await tx.update(roomBookings).set({ status: "REJECTED", updatedAt: new Date() }).where(eq(roomBookings.requestId, id));
        await tx
          .update(requests)
          .set({ status: "REJECTED", updatedAt: new Date() })
          .where(eq(requests.id, id));
        await logApproval(tx, {
          requestId: id,
          actorId: user.id,
          action: spec.action,
          note: body.note || null,
          fromStatus: from,
          toStatus: spec.to,
        });
      });
      await releaseSlots(id);
    } else {
      await db.transaction(async (tx) => {
        await tx.update(requests).set({ status: spec.to, updatedAt: new Date() }).where(eq(requests.id, id));
        await logApproval(tx, {
          requestId: id,
          actorId: user.id,
          action: spec.action,
          note: body.note || null,
          fromStatus: from,
          toStatus: spec.to,
        });
      });
    }

    await audit(user, `REQUEST_${spec.action}`, "request", id, {
      number: reqRow.requestNumber,
      from,
      to: spec.to,
      note: body.note,
    });

    if (reqRow.createdBy !== user.id) {
      const titles: Record<string, string> = {
        VERIFY: "Pengajuan Anda terverifikasi",
        REVIEW: "Pengajuan Anda sedang ditinjau admin",
        REVISION: "Pengajuan Anda perlu revisi",
        APPROVE: "Pengajuan Anda DISETUJUI",
        REJECT: "Pengajuan Anda ditolak",
      };
      await notifyUser(reqRow.createdBy, {
        title: titles[spec.action] ?? `Status pengajuan berubah menjadi ${spec.to}`,
        message: `${reqRow.requestNumber} (${reqRow.title ?? reqRow.type})${body.note ? ` — Catatan: ${body.note}` : ""}. Status: ${spec.to}`,
        link: `/pengajuan/${id}`,
        type: spec.action === "APPROVE" ? "SUCCESS" : spec.action === "REJECT" || spec.action === "REVISION" ? "WARNING" : "INFO",
      });
    }
    return ok({ message: `Status diubah menjadi ${spec.to}`, from, to: spec.to });
  } catch (e) {
    return handleError(e);
  }
}
