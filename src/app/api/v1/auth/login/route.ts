import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { err, handleError, ok, audit } from "@/lib/http";
import { createSession, setSessionCookie, verifyPassword, getSessionUser } from "@/lib/auth";
import { loginSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  try {
    const body = loginSchema.parse(await req.json());
    const email = body.email.toLowerCase().trim();
    const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!u || !verifyPassword(body.password, u.passwordHash)) {
      return err("Email atau password salah.", 401);
    }
    if (!u.isActive) return err("Akun Anda dinonaktifkan. Hubungi administrator.", 403);
    const token = await createSession(u.id);
    await setSessionCookie(token);
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
    await audit(null, "LOGIN", "user", u.id, { email });
    const sessionUser = await getSessionUser();
    return ok({ user: sessionUser });
  } catch (e) {
    return handleError(e);
  }
}
