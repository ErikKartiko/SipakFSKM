import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { buildings } from "@/db/schema";
import { audit, err, handleError, ok, requireRoles } from "@/lib/http";
import { buildingSchema } from "@/lib/validations";
import { ADMIN_ROLES } from "@/lib/constants";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const [b] = await db.select().from(buildings).where(eq(buildings.id, id)).limit(1);
    if (!b) return err("Gedung tidak ditemukan", 404);
    return ok({ item: b });
  } catch (e) {
    return handleError(e);
  }
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireRoles(ADMIN_ROLES as never);
    if ("status" in auth) return auth;
    const body = buildingSchema.partial().parse(await req.json());
    const [b] = await db.select().from(buildings).where(eq(buildings.id, id)).limit(1);
    if (!b) return err("Gedung tidak ditemukan", 404);
    await db
      .update(buildings)
      .set({ ...body, code: body.code ? body.code.toUpperCase() : undefined, updatedAt: new Date() })
      .where(eq(buildings.id, id));
    await audit(auth.user, "BUILDING_UPDATE", "building", id, body);
    return ok({ message: "Gedung diperbarui" });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireRoles(["SUPER_ADMIN"]);
    if ("status" in auth) return auth;
    await db.delete(buildings).where(eq(buildings.id, id));
    await audit(auth.user, "BUILDING_DELETE", "building", id, {});
    return ok({ message: "Gedung dihapus" });
  } catch (e) {
    return handleError(e);
  }
}
