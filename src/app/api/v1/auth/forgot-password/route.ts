import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db } from "@/db";
import { users } from "@/db/schema";
import { handleError, ok, audit } from "@/lib/http";
import { forgotSchema } from "@/lib/validations";
import { sendEmail } from "@/lib/notify";

export async function POST(req: NextRequest) {
  try {
    const { email } = forgotSchema.parse(await req.json());
    const [u] = await db.select().from(users).where(eq(users.email, email.toLowerCase().trim())).limit(1);
    // Respons generik agar tidak membocorkan email terdaftar
    if (u) {
      const token = randomBytes(32).toString("hex");
      await db
        .update(users)
        .set({ resetToken: token, resetExpiresAt: new Date(Date.now() + 60 * 60 * 1000) })
        .where(eq(users.id, u.id));
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
      await sendEmail({
        to: u.email,
        subject: "[SIPAK FASILKOM] Reset Password",
        text: `Anda meminta reset password. Buka tautan berikut untuk mengatur password baru (berlaku 1 jam):\n${appUrl}/reset-password?token=${token}\n\nJika Anda tidak meminta ini, abaikan email ini.`,
      });
      await audit(null, "FORGOT_PASSWORD_REQUEST", "user", u.id, { email: u.email });
    }
    return ok({ message: "Jika email terdaftar, tautan reset password telah dikirim." });
  } catch (e) {
    return handleError(e);
  }
}
