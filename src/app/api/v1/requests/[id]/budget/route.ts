import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { budgets, requests } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";
import { budgetPatchSchema } from "@/lib/validations";
import { canAccessRequest, logApproval } from "@/lib/request-service";
import { notifyUser } from "@/lib/notify";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const allowed = await canAccessRequest(auth.user, id, ADMIN_ROLES);
    if (!allowed) return err("Tidak berhak", 403);
    const [b] = await db.select().from(budgets).where(eq(budgets.requestId, id)).limit(1);
    return ok({ budget: b ?? null });
  } catch (e) {
    return handleError(e);
  }
}

// Hanya admin yang boleh mengubah status persetujuan anggaran (pengguna tidak bisa mengubah sepihak)
export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireRolesAdmin();
    if ("status" in auth) return auth;
    const user = auth.user;
    const body = budgetPatchSchema.parse(await req.json());
    const [reqRow] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
    if (!reqRow) return err("Pengajuan tidak ditemukan", 404);
    const [existing] = await db.select().from(budgets).where(eq(budgets.requestId, id)).limit(1);
    const values = {
      fundingSource: body.fundingSource ?? existing?.fundingSource ?? null,
      fundStatus: (body.fundStatus ?? existing?.fundStatus ?? "UNKNOWN") as never,
      estimatedAmount: body.estimatedAmount !== undefined ? String(body.estimatedAmount) : existing?.estimatedAmount ?? "0",
      requestedAmount: body.requestedAmount !== undefined ? String(body.requestedAmount) : existing?.requestedAmount ?? "0",
      approvedAmount: body.approvedAmount !== undefined ? (body.approvedAmount === null ? null : String(body.approvedAmount)) : existing?.approvedAmount ?? null,
      notes: body.notes ?? existing?.notes ?? null,
      decidedBy: user.id,
      decidedAt: new Date(),
      updatedAt: new Date(),
    };
    if (existing) {
      await db.update(budgets).set(values).where(eq(budgets.requestId, id));
    } else {
      await db.insert(budgets).values({ requestId: id, ...values });
    }
    await db.transaction(async (tx) => {
      await logApproval(tx, {
        requestId: id,
        actorId: user.id,
        action: "BUDGET_UPDATE",
        note: `Status dana: ${body.fundStatus ?? existing?.fundStatus ?? "UNKNOWN"}${body.approvedAmount !== undefined ? `, disetujui: ${body.approvedAmount}` : ""}`,
        fromStatus: reqRow.status as never,
        toStatus: reqRow.status as never,
      });
    });
    await audit(user, "BUDGET_UPDATE", "request", id, body);
    if (reqRow.createdBy !== user.id) {
      await notifyUser(reqRow.createdBy, {
        title: "Anggaran pengajuan Anda diperbarui",
        message: `${reqRow.requestNumber}: status dana ${values.fundStatus}${values.approvedAmount ? `, anggaran disetujui Rp ${values.approvedAmount}` : ""}`,
        link: `/pengajuan/${id}`,
        type: "INFO",
      });
    }
    return ok({ message: "Anggaran diperbarui" });
  } catch (e) {
    return handleError(e);
  }
}

import { requireRoles } from "@/lib/http";
async function requireRolesAdmin() {
  return requireRoles(ADMIN_ROLES as never);
}
