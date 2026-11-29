import { NextRequest } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { err, handleError, requireUser } from "@/lib/http";
import { canAccessRequest } from "@/lib/request-service";
import { audit } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (!doc) return err("Dokumen tidak ditemukan", 404);
    const allowed = await canAccessRequest(user, doc.requestId, ADMIN_ROLES);
    if (!allowed) return err("Anda tidak berhak mengunduh dokumen ini", 403);
    const abs = path.join(process.cwd(), doc.storagePath);
    if (!abs.startsWith(path.join(process.cwd(), "uploads"))) return err("Path tidak valid", 400);
    const data = await readFile(abs);
    await audit(user, "DOCUMENT_DOWNLOAD", "document", id, { requestId: doc.requestId, file: doc.fileName });
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `attachment; filename="${encodeURIComponent(doc.fileName)}"`,
        "Content-Length": String(doc.sizeBytes),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
