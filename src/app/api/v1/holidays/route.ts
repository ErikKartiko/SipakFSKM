import { NextRequest } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { holidays } from "@/db/schema";
import { audit, handleError, ok, requireRoles } from "@/lib/http";
import { holidaySchema } from "@/lib/validations";

export async function GET() {
  try {
    const rows = await db.select().from(holidays).orderBy(asc(holidays.date));
    return ok({ items: rows });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles(["SUPER_ADMIN"]);
    if ("status" in auth) return auth;
    const body = holidaySchema.parse(await req.json());
    const [h] = await db.insert(holidays).values(body).onConflictDoNothing().returning();
    await audit(auth.user, "HOLIDAY_CREATE", "holiday", h?.id ?? null, body);
    return ok({ item: h ?? null, message: "Hari libur ditambahkan" }, 201);
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireRoles(["SUPER_ADMIN"]);
    if ("status" in auth) return auth;
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return ok({ message: "id wajib" });
    await db.delete(holidays).where(eq(holidays.id, id));
    await audit(auth.user, "HOLIDAY_DELETE", "holiday", id, {});
    return ok({ message: "Hari libur dihapus" });
  } catch (e) {
    return handleError(e);
  }
}
