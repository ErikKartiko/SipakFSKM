import { NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, requests } from "@/db/schema";
import { ADMIN_ROLES, MAX_FILE_SIZE } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";
import { canAccessRequest } from "@/lib/request-service";
import { storeUpload } from "@/lib/storage";
import { docMetaSchema } from "@/lib/validations";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const allowed = await canAccessRequest(auth.user, id, ADMIN_ROLES);
    if (!allowed) return err("Tidak berhak", 403);
    const docs = await db
      .select()
      .from(documents)
      .where(eq(documents.requestId, id))
      .orderBy(desc(documents.createdAt));
    return ok({ items: docs });
  } catch (e) {
    return handleError(e);
  }
}

// Upload multiple files (multipart/form-data): files[] + docType + title per file via fields docType,title (sama untuk semua) atau docTypes[i]
export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const [reqRow] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
    if (!reqRow) return err("Pengajuan tidak ditemukan", 404);
    const isOwner = reqRow.createdBy === user.id;
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    // Pemilik dapat melengkapi dokumen selama pengajuan belum final (ditolak/dibatalkan/ditutup)
    const blockedStatuses = ["REJECTED", "CANCELLED", "CLOSED"];
    if (!isAdmin && (!isOwner || blockedStatuses.includes(reqRow.status)))
      return err("Pengajuan tidak dalam status yang dapat dilengkapi dokumen", 403);

    const form = await req.formData();
    const files = form.getAll("files").filter((f): f is File => f instanceof File);
    if (!files.length) return err("Tidak ada file yang diunggah", 422);
    const meta = docMetaSchema.parse({
      docType: form.get("docType") ?? "LAINNYA",
      title: form.get("title") ?? files[0].name,
    });
    if (files.length * 1 > 20) return err("Maksimal 20 file sekali unggah", 422);

    const created: string[] = [];
    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) return err(`File ${file.name} melebihi ${MAX_FILE_SIZE / 1024 / 1024} MB`, 422);
      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await storeUpload({
        buffer,
        originalName: file.name,
        mimeType: file.type || "application/octet-stream",
        requestId: id,
      });
      // versioning: versi baru untuk kombinasi request+docType; versi lama tetap tersimpan
      const [last] = await db
        .select({ version: documents.version })
        .from(documents)
        .where(eq(documents.requestId, id))
        .orderBy(desc(documents.version))
        .limit(1);
      const version = (last?.version ?? 0) + 1;
      await db.update(documents).set({ isLatest: false }).where(eq(documents.requestId, id));
      const [doc] = await db
        .insert(documents)
        .values({
          requestId: id,
          docType: meta.docType as never,
          title: files.length > 1 ? `${meta.title} - ${file.name}` : meta.title,
          fileName: stored.fileName,
          storagePath: stored.storagePath,
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          version,
          isLatest: true,
          uploadedBy: user.id,
        })
        .returning({ id: documents.id });
      created.push(doc.id);
    }
    await audit(user, "DOCUMENT_UPLOAD", "request", id, { files: files.map((f) => f.name), count: files.length });
    return ok({ ids: created, message: `${files.length} dokumen berhasil diunggah (v${created.length ? "" : ""})` }, 201);
  } catch (e) {
    return handleError(e);
  }
}
