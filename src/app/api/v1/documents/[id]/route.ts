import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";
import { canAccessRequest } from "@/lib/request-service";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (!doc) return err("Dokumen tidak ditemukan", 404);
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    const allowed = await canAccessRequest(user, doc.requestId, ADMIN_ROLES);
    if (!allowed || (!isAdmin && doc.uploadedBy !== user.id))
      return err("Tidak berhak menghapus dokumen ini", 403);
    // soft delete: tandai bukan latest; file tetap ada untuk versioning
    await db.update(documents).set({ isLatest: false }).where(eq(documents.id, id));
    await audit(user, "DOCUMENT_REMOVE", "document", id, { requestId: doc.requestId });
    return ok({ message: "Dokumen ditandai tidak aktif (riwayat versi tetap tersimpan)" });
  } catch (e) {
    return handleError(e);
  }
}
