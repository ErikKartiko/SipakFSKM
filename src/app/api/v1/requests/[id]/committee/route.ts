import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { committeeMembers, committees, requests } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireUser } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  name: z.string().min(2).max(200), // jabatan/kelompok panitia
  members: z
    .array(
      z.object({
        name: z.string().min(2).max(200),
        role: z.string().max(120).optional(),
        userId: z.string().uuid().nullable().optional(),
      }),
    )
    .default([]),
});

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const rows = await db.select().from(committees).where(eq(committees.requestId, id));
    const members = await db
      .select()
      .from(committeeMembers)
      .where(eq(committeeMembers.committeeId, sql_any(rows.map((r) => r.id))));
    return ok({ items: rows, members });
  } catch (e) {
    return handleError(e);
  }
}

import { sql } from "drizzle-orm";
function sql_any(ids: string[]) {
  if (!ids.length) return sql`false`;
  return sql`${committeeMembers.committeeId} IN (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`;
}

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    if (!user.roles.some((r) => ADMIN_ROLES.includes(r))) return err("Hanya admin yang dapat menetapkan panitia", 403);
    const body = schema.parse(await req.json());
    const [reqRow] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
    if (!reqRow) return err("Pengajuan tidak ditemukan", 404);
    const [c] = await db
      .insert(committees)
      .values({ requestId: id, name: body.name, createdBy: user.id })
      .returning();
    for (const m of body.members) {
      await db.insert(committeeMembers).values({
        committeeId: c.id,
        userId: m.userId ?? null,
        name: m.name,
        role: m.role ?? null,
      });
    }
    await audit(user, "COMMITTEE_SET", "request", id, body);
    return ok({ item: c }, 201);
  } catch (e) {
    return handleError(e);
  }
}
