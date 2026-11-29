import { NextRequest } from "next/server";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { departments, roles, userRoles, users } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, parsePagination, requireRoles, requireUser } from "@/lib/http";
import { hashPassword } from "@/lib/auth";
import { registerSchema, userPatchSchema } from "@/lib/validations";
import { z } from "zod";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles([...ADMIN_ROLES, "LEADERSHIP"]);
    if ("status" in auth) return auth;
    const sp = req.nextUrl.searchParams;
    const { page, pageSize, offset } = parsePagination(sp);
    const q = sp.get("q")?.trim();
    const roleFilter = sp.get("role");
    const where = q
      ? or(ilike(users.email, `%${q}%`), ilike(users.fullName, `%${q}%`), ilike(users.nipNim, `%${q}%`))
      : undefined;
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        nipNim: users.nipNim,
        phone: users.phone,
        departmentName: departments.name,
        isActive: users.isActive,
        emailVerified: users.emailVerified,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
        roles: sql<string[]>`COALESCE(array_agg(DISTINCT roles.code::text) FILTER (WHERE roles.code IS NOT NULL), '{}'::text[])`,
      })
      .from(users)
      .leftJoin(departments, eq(users.departmentId, departments.id))
      .leftJoin(userRoles, eq(userRoles.userId, users.id))
      .leftJoin(roles, eq(userRoles.roleId, roles.id))
      .where(where)
      .groupBy(users.id, departments.name)
      .orderBy(desc(users.createdAt))
      .limit(pageSize)
      .offset(offset);
    const filtered = roleFilter ? rows.filter((r) => r.roles.includes(roleFilter)) : rows;
    const [countRow] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(users)
      .where(where);
    return ok({ items: filtered, total: countRow?.c ?? 0, page, pageSize });
  } catch (e) {
    return handleError(e);
  }
}

const createUserSchema = registerSchema.extend({ roles: z.array(z.string()).default(["STUDENT"]) });

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles(["SUPER_ADMIN"]);
    if ("status" in auth) return auth;
    const body = createUserSchema.parse(await req.json());
    const email = body.email.toLowerCase().trim();
    const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing) return err("Email sudah terdaftar", 409);
    const [created] = await db
      .insert(users)
      .values({
        email,
        passwordHash: hashPassword(body.password),
        fullName: body.fullName,
        nipNim: body.nipNim || null,
        phone: body.phone || null,
        departmentId: body.departmentId || null,
        emailVerified: true,
        isActive: true,
      })
      .returning({ id: users.id });
    for (const code of body.roles) {
      const [role] = await db.select().from(roles).where(eq(roles.code, code as never)).limit(1);
      if (role) {
        await db.insert(userRoles).values({ userId: created.id, roleId: role.id, assignedBy: auth.user.id });
      }
    }
    await audit(auth.user, "USER_CREATE", "user", created.id, { email, roles: body.roles });
    return ok({ id: created.id }, 201);
  } catch (e) {
    return handleError(e);
  }
}
