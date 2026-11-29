import nodemailer from "nodemailer";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { emailLogs, notifications, systemSettings, users } from "@/db/schema";

export async function createNotification(opts: {
  userId: string;
  title: string;
  message: string;
  link?: string;
  type?: "INFO" | "SUCCESS" | "WARNING" | "ERROR";
}) {
  await db.insert(notifications).values({
    userId: opts.userId,
    title: opts.title,
    message: opts.message,
    link: opts.link ?? null,
    type: opts.type ?? "INFO",
  });
}

export async function notifyUser(
  userId: string,
  opts: { title: string; message: string; link?: string; type?: "INFO" | "SUCCESS" | "WARNING" | "ERROR" },
) {
  await createNotification({ userId, ...opts });
  const [u] = await db.select({ email: users.email, fullName: users.fullName }).from(users).where(eq(users.id, userId)).limit(1);
  if (u) {
    await sendEmail({
      to: u.email,
      subject: `[SIPAK FASILKOM] ${opts.title}`,
      text: `${opts.message}\n\n${opts.link ? `Detail: ${process.env.NEXT_PUBLIC_APP_URL ?? ""}${opts.link}` : ""}`,
    });
  }
}

type EmailInput = { to: string; subject: string; text: string; requestId?: string | null };

/** Mengirim email bila SMTP dikonfigurasi; jika tidak, dicatat sebagai SKIPPED_NO_SMTP (tidak ada notifikasi palsu). */
export async function sendEmail(input: EmailInput): Promise<void> {
  const host = process.env.SMTP_HOST;
  if (!host) {
    await db.insert(emailLogs).values({
      toEmail: input.to,
      subject: input.subject,
      body: input.text,
      status: "SKIPPED_NO_SMTP",
      error: "SMTP_HOST belum dikonfigurasi",
      requestId: input.requestId ?? null,
    });
    return;
  }
  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT ?? 587) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD ?? "" }
        : undefined,
    });
    await transporter.sendMail({
      from: process.env.EMAIL_FROM ?? `SIPAK FASILKOM <no-reply@fasilkom.unej.ac.id>`,
      to: input.to,
      subject: input.subject,
      text: input.text,
    });
    await db.insert(emailLogs).values({
      toEmail: input.to,
      subject: input.subject,
      body: input.text,
      status: "SENT",
      requestId: input.requestId ?? null,
    });
  } catch (e) {
    await db.insert(emailLogs).values({
      toEmail: input.to,
      subject: input.subject,
      body: input.text,
      status: "FAILED",
      error: e instanceof Error ? e.message : String(e),
      requestId: input.requestId ?? null,
    });
  }
}

export async function cleanupOldLogs() {
  // bersihkan log email & notifikasi lebih dari 90 hari (otomatis, best-effort)
  try {
    await db
      .delete(emailLogs)
      .where(gt(sql`now()`, sql`created_at + interval '90 days'` as never));
    await db
      .delete(notifications)
      .where(and(eq(notifications.isRead, true), gt(sql`now()`, sql`created_at + interval '90 days'` as never)));
  } catch {
    /* abaikan */
  }
}

export async function getSettingRaw(key: string) {
  const [row] = await db.select().from(systemSettings).where(eq(systemSettings.key, key)).limit(1);
  return row?.value;
}
