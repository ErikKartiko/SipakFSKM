import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";
import { requestSchema } from "@/lib/validations";
import { canAccessRequest, getRequestDetail, upsertRequest } from "@/lib/request-service";
import { checkLeadTime, needsActivity, needsRoom } from "@/lib/workflow";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const allowed = await canAccessRequest(user, id, ADMIN_ROLES);
    if (!allowed) return err("Anda tidak berhak melihat pengajuan ini", 403);
    const detail = await getRequestDetail(id, { includeInternalComments: user.roles.some((r) => ADMIN_ROLES.includes(r)) });
    if (!detail) return err("Pengajuan tidak ditemukan", 404);
    return ok({ ...detail });
  } catch (e) {
    return handleError(e);
  }
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const [existing] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
    if (!existing) return err("Pengajuan tidak ditemukan", 404);
    if (existing.createdBy !== user.id) return err("Hanya pemilik yang dapat mengubah pengajuan", 403);
    const editable = ["DRAFT", "REVISION_REQUIRED"];
    if (!editable.includes(existing.status))
      return err(`Pengajuan dengan status ${existing.status} tidak dapat diubah`, 409);
    const body = requestSchema.parse(await req.json());
    if (needsActivity(body.type)) {
      if (!body.title?.trim()) return err("Nama kegiatan wajib diisi", 422);
      if (!body.scheduleDate) return err("Tanggal kegiatan wajib diisi", 422);
    }
    if (needsRoom(body.type) && !body.bookings.length)
      return err("Peminjaman ruangan wajib memilih minimal satu ruangan", 422);
    if (!body.isDraft && needsActivity(body.type) && body.scheduleDate) {
      const lead = await checkLeadTime({
        scheduleDate: body.scheduleDate,
        activityType: body.activityType,
        hasTor: false,
      });
      if (!lead.ok) return err(lead.reason ?? "Tenggat waktu belum terpenuhi", 422);
    }
    const result = await upsertRequest(body, user, id);
    if (!body.isDraft && existing.status === "REVISION_REQUIRED") {
      await db
        .update(requests)
        .set({ status: "SUBMITTED", submittedAt: new Date(), updatedAt: new Date() })
        .where(eq(requests.id, id));
      const { logApproval } = await import("@/lib/request-service");
      await db.transaction(async (tx) => {
        await logApproval(tx, {
          requestId: id,
          actorId: user.id,
          action: "RESUBMIT",
          fromStatus: "REVISION_REQUIRED",
          toStatus: "SUBMITTED",
        });
      });
    }
    await audit(user, body.isDraft ? "REQUEST_DRAFT_UPDATE" : "REQUEST_UPDATE", "request", id, {
      number: result.requestNumber,
    });
    return ok({ id: result.id, requestNumber: result.requestNumber });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const [existing] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
    if (!existing) return err("Pengajuan tidak ditemukan", 404);
    if (existing.createdBy !== user.id) return err("Hanya pemilik yang dapat menghapus draft", 403);
    if (existing.status !== "DRAFT") return err("Hanya draft yang dapat dihapus", 409);
    await db.delete(requests).where(eq(requests.id, id));
    await audit(user, "REQUEST_DELETE", "request", id, {});
    return ok({ message: "Draft dihapus" });
  } catch (e) {
    return handleError(e);
  }
}
