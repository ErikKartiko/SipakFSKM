import { NextRequest } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { departments } from "@/db/schema";
import { audit, handleError, ok, requireRoles } from "@/lib/http";
import { z } from "zod";

export async function GET() {
  try {
    const rows = await db.select().from(departments).where(eq(departments.isActive, true)).orderBy(asc(departments.name));
    return ok({ items: rows });
  } catch (e) {
    return handleError(e);
  }
}

const schema = z.object({
  code: z.string().min(2).max(30),
  name: z.string().min(3).max(200),
  type: z.enum(["PRODI", "UNIT"]).default("PRODI"),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles(["SUPER_ADMIN"]);
    if ("status" in auth) return auth;
    const body = schema.parse(await req.json());
    const [created] = await db
      .insert(departments)
      .values({ code: body.code.toUpperCase(), name: body.name, type: body.type })
      .returning();
    await audit(auth.user, "DEPARTMENT_CREATE", "department", created.id, body);
    return ok({ item: created }, 201);
  } catch (e) {
    return handleError(e);
  }
}
