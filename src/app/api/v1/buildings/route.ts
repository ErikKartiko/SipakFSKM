import { NextRequest } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { buildings } from "@/db/schema";
import { audit, handleError, ok, requireRoles } from "@/lib/http";
import { buildingSchema } from "@/lib/validations";
import { ADMIN_ROLES } from "@/lib/constants";

export async function GET() {
  try {
    const rows = await db.select().from(buildings).orderBy(asc(buildings.name));
    return ok({ items: rows });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles(ADMIN_ROLES as never);
    if ("status" in auth) return auth;
    const body = buildingSchema.parse(await req.json());
    const [created] = await db
      .insert(buildings)
      .values({
        code: body.code.toUpperCase(),
        name: body.name,
        description: body.description ?? null,
        floors: body.floors,
        isActive: body.isActive,
      })
      .returning();
    await audit(auth.user, "BUILDING_CREATE", "building", created.id, body);
    return ok({ item: created }, 201);
  } catch (e) {
    return handleError(e);
  }
}
