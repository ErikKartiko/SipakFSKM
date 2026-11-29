import { NextRequest } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { err, handleError, ok, audit } from "@/lib/http";
import { hashPassword } from "@/lib/auth";
import { resetSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  try {
    const body = resetSchema.parse(await req.json());
    const [u] = await db
      .select()
      .from(users)
      .where(and(eq(users.resetToken, body.token), gt(users.resetExpiresAt, new Date())))
      .limit(1);
    if (!u) return err("Token reset tidak valid atau sudah kedaluwarsa.", 400);
    await db
      .update(users)
      .set({ passwordHash: hashPassword(body.password), resetToken: null, resetExpiresAt: null })
      .where(eq(users.id, u.id));
    await audit(null, "RESET_PASSWORD", "user", u.id, {});
    return ok({ message: "Password berhasil diubah. Silakan login dengan password baru." });
  } catch (e) {
    return handleError(e);
  }
}
