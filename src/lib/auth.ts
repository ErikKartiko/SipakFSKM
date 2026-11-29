import { cookies, headers } from "next/headers";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { departments, roles, sessions, userRoles, users } from "@/db/schema";
import type { RoleCode } from "./constants";

export const SESSION_COOKIE = "sipak_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [algo, salt, hash] = stored.split(":");
    if (algo !== "scrypt" || !salt || !hash) return false;
    const candidate = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, "hex");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  nipNim: string | null;
  phone: string | null;
  departmentId: string | null;
  departmentName: string | null;
  isActive: boolean;
  emailVerified: boolean;
  roles: RoleCode[];
};

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(48).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const h = await headers();
  await db.insert(sessions).values({
    userId,
    tokenHash,
    userAgent: h.get("user-agent") ?? undefined,
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
    expiresAt,
  });
  return token;
}

export async function setSessionCookie(token: string) {
  const c = await cookies();
  c.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function clearSessionCookie() {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE)?.value;
  c.delete(SESSION_COOKIE);
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = hashToken(token);
  const [sess] = await db
    .select({ id: sessions.id, userId: sessions.userId, expiresAt: sessions.expiresAt })
    .from(sessions)
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);
  if (!sess) return null;
  if (sess.expiresAt < new Date()) {
    await db.delete(sessions).where(eq(sessions.id, sess.id));
    return null;
  }
  const [u] = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      nipNim: users.nipNim,
      phone: users.phone,
      departmentId: users.departmentId,
      isActive: users.isActive,
      emailVerified: users.emailVerified,
      departmentName: departments.name,
    })
    .from(users)
    .leftJoin(departments, eq(users.departmentId, departments.id))
    .where(eq(users.id, sess.userId))
    .limit(1);
  if (!u || !u.isActive) return null;
  const userRoleRows = await db
    .select({ code: roles.code })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, u.id));
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    nipNim: u.nipNim,
    phone: u.phone,
    departmentId: u.departmentId,
    departmentName: u.departmentName,
    isActive: u.isActive,
    emailVerified: u.emailVerified,
    roles: userRoleRows.map((r) => r.code as RoleCode),
  };
}

export function hasRole(user: SessionUser | null, allowed: RoleCode[]): boolean {
  if (!user) return false;
  return user.roles.some((r) => allowed.includes(r));
}
