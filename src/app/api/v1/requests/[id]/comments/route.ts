import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { requestComments } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";
import { commentSchema } from "@/lib/validations";
import { canAccessRequest } from "@/lib/request-service";
import { notifyUser } from "@/lib/notify";
import { requests } from "@/db/schema";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const allowed = await canAccessRequest(user, id, ADMIN_ROLES);
    if (!allowed) return err("Tidak berhak mengomentari pengajuan ini", 403);
    const body = commentSchema.parse(await req.json());
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    const isInternal = body.isInternal && isAdmin;
    await db.insert(requestComments).values({
      requestId: id,
      authorId: user.id,
      comment: body.comment,
      isInternal,
    });
    await audit(user, "REQUEST_COMMENT", "request", id, { comment: body.comment.slice(0, 200) });
    // notifikasi ke pemilik bila admin yang berkomentar (non-internal)
    if (isAdmin && !isInternal) {
      const [r] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
      if (r && r.createdBy !== user.id) {
        await notifyUser(r.createdBy, {
          title: "Komentar baru pada pengajuan Anda",
          message: `${user.fullName}: ${body.comment.slice(0, 160)}`,
          link: `/pengajuan/${id}`,
          type: "INFO",
        });
      }
    }
    return ok({ message: "Komentar ditambahkan" }, 201);
  } catch (e) {
    return handleError(e);
  }
}
