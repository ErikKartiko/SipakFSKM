import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { departments, roles, userRoles, users } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireRoles, requireUser } from "@/lib/http";
import { userPatchSchema } from "@/lib/validations";
import { sql } from "drizzle-orm";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const isSelf = auth.user.id === id;
    const isAdmin = auth.user.roles.some((r) => ADMIN_ROLES.includes(r));
    if (!isSelf && !isAdmin) return err("Tidak berhak melihat data pengguna lain", 403);
    const [u] = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        nipNim: users.nipNim,
        phone: users.phone,
        departmentId: users.departmentId,
        departmentName: departments.name,
        isActive: users.isActive,
        emailVerified: users.emailVerified,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
        roles: sql<string[]>`COALESCE(array_agg(DISTINCT roles.code::text) FILTER (WHERE roles.code IS NOT NULL), '{}'::text[])`,
      })
      .from(users)
      .leftJoin(departments, eq(users.departmentId, departments.id))
      .leftJoin(userRoles, eq(userRoles.userId, users.id))
      .leftJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(users.id, id))
      .groupBy(users.id, departments.name)
      .limit(1);
    if (!u) return err("Pengguna tidak ditemukan", 404);
    return ok({ user: u });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const isSelf = auth.user.id === id;
    const isSuper = auth.user.roles.includes("SUPER_ADMIN");
    const isAdmin = auth.user.roles.some((r) => ADMIN_ROLES.includes(r));
    if (!isSelf && !isAdmin) return err("Tidak berhak mengubah data pengguna lain", 403);
    const body = userPatchSchema.parse(await req.json());
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (body.fullName !== undefined) update.fullName = body.fullName;
    if (body.nipNim !== undefined) update.nipNim = body.nipNim;
    if (body.phone !== undefined) update.phone = body.phone;
    if (body.departmentId !== undefined) update.departmentId = body.departmentId || null;
    if (isAdmin || isSuper) {
      if (body.isActive !== undefined) update.isActive = body.isActive;
      if (body.emailVerified !== undefined) update.emailVerified = body.emailVerified;
    }
    await db.update(users).set(update).where(eq(users.id, id));
    await audit(auth.user, isSelf ? "PROFILE_UPDATE" : "USER_UPDATE", "user", id, body);
    return ok({ message: "Profil berhasil diperbarui" });
  } catch (e) {
    return handleError(e);
  }
}
