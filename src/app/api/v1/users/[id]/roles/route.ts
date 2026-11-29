import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { roles, userRoles } from "@/db/schema";
import { audit, err, handleError, ok, requireRoles } from "@/lib/http";
import { rolesPatchSchema } from "@/lib/validations";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireRoles(["SUPER_ADMIN"]);
    if ("status" in auth) return auth;
    const body = rolesPatchSchema.parse(await req.json());
    await db.transaction(async (tx) => {
      await tx.delete(userRoles).where(eq(userRoles.userId, id));
      for (const code of body.roles) {
        const [role] = await tx.select().from(roles).where(eq(roles.code, code as never)).limit(1);
        if (role) {
          await tx.insert(userRoles).values({ userId: id, roleId: role.id, assignedBy: auth.user.id });
        }
      }
    });
    await audit(auth.user, "USER_ROLES_UPDATE", "user", id, { roles: body.roles });
    return ok({ message: "Role pengguna berhasil diperbarui" });
  } catch (e) {
    return handleError(e);
  }
}
