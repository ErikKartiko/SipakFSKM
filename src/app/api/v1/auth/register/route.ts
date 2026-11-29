import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { departments, roles, userRoles, users } from "@/db/schema";
import { err, handleError, ok, audit } from "@/lib/http";
import { hashPassword } from "@/lib/auth";
import { registerSchema } from "@/lib/validations";
import { getSettings } from "@/lib/workflow";
import { randomBytes } from "node:crypto";

export async function POST(req: NextRequest) {
  try {
    const body = registerSchema.parse(await req.json());
    const email = body.email.toLowerCase().trim();
    const settings = await getSettings();
    const domain = email.split("@")[1] ?? "";
    const whitelist = settings.emailWhitelistDomains.map((d) => d.toLowerCase());
    if (whitelist.length > 0 && !whitelist.some((d) => domain === d || domain.endsWith(`.${d}`))) {
      return err(
        `Registrasi mandiri hanya untuk domain email yang diizinkan: ${whitelist.join(", ")}. Hubungi Super Admin untuk aktivasi akun.`,
        403,
      );
    }
    const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing) return err("Email sudah terdaftar. Silakan login atau gunakan lupa password.", 409);

    const verificationToken = randomBytes(32).toString("hex");
    const [created] = await db
      .insert(users)
      .values({
        email,
        passwordHash: hashPassword(body.password),
        fullName: body.fullName,
        nipNim: body.nipNim || null,
        phone: body.phone || null,
        departmentId: body.departmentId || null,
        emailVerified: false,
        verificationToken,
      })
      .returning({ id: users.id });

    // Role default: mahasiswa. Role lain ditetapkan oleh Super Admin.
    const [studentRole] = await db.select().from(roles).where(eq(roles.code, "STUDENT")).limit(1);
    if (studentRole) {
      await db.insert(userRoles).values({ userId: created.id, roleId: studentRole.id });
    }
    await audit(null, "REGISTER", "user", created.id, { email });
    return ok(
      {
        id: created.id,
        email,
        message:
          "Akun berhasil dibuat. Akun aktif dengan role Mahasiswa; verifikasi email akan diaktifkan setelah SMTP dikonfigurasi.",
      },
      201,
    );
  } catch (e) {
    return handleError(e);
  }
}

export async function GET() {
  // daftar domain whitelist untuk ditampilkan di halaman register
  try {
    const settings = await getSettings();
    return ok({ emailWhitelistDomains: settings.emailWhitelistDomains, departments: await db.select().from(departments).orderBy(departments.name) });
  } catch (e) {
    return handleError(e);
  }
}
