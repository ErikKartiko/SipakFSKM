import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { internalTasks } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";
import { taskSchema } from "@/lib/validations";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const [t] = await db.select().from(internalTasks).where(eq(internalTasks.id, id)).limit(1);
    if (!t) return err("Tugas tidak ditemukan", 404);
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    const isPic = t.picUserId === user.id;
    if (!isAdmin && !isPic) return err("Tidak berhak mengubah tugas ini", 403);
    const body = taskSchema.partial().parse(await req.json());
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if (body.title !== undefined) set.title = body.title;
    if (body.description !== undefined) set.description = body.description;
    if (isAdmin && body.picUserId !== undefined) set.picUserId = body.picUserId;
    if (body.dueDate !== undefined) set.dueDate = body.dueDate;
    if (body.notes !== undefined) set.notes = body.notes;
    if (body.status !== undefined) {
      set.status = body.status;
      if (body.status === "COMPLETED") set.completedAt = new Date();
    }
    await db.update(internalTasks).set(set).where(eq(internalTasks.id, id));
    await audit(user, "TASK_UPDATE", "task", id, body);
    return ok({ message: "Tugas diperbarui" });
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
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    if (!isAdmin) return err("Hanya admin yang dapat menghapus tugas", 403);
    await db.delete(internalTasks).where(eq(internalTasks.id, id));
    await audit(user, "TASK_DELETE", "task", id, {});
    return ok({ message: "Tugas dihapus" });
  } catch (e) {
    return handleError(e);
  }
}
