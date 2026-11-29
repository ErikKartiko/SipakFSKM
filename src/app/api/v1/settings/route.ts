import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { audit, handleError, ok, requireRoles } from "@/lib/http";
import { settingsSchema } from "@/lib/validations";
import { getSettings } from "@/lib/workflow";

export async function GET() {
  try {
    const settings = await getSettings();
    return ok({ settings });
  } catch (e) {
    return handleError(e);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireRoles(["SUPER_ADMIN"]);
    if ("status" in auth) return auth;
    const body = settingsSchema.parse(await req.json());
    for (const [key, value] of Object.entries(body)) {
      await db
        .insert(systemSettings)
        .values({ key, value: value as never, updatedAt: new Date(), updatedBy: auth.user.id })
        .onConflictDoUpdate({ target: systemSettings.key, set: { value: value as never, updatedAt: new Date(), updatedBy: auth.user.id } });
    }
    await audit(auth.user, "SETTINGS_UPDATE", "settings", null, body);
    return ok({ message: "Pengaturan sistem diperbarui", settings: body });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: NextRequest) {
  return PUT(req);
}
