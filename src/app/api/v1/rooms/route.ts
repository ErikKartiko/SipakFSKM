import { NextRequest } from "next/server";
import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { buildings, rooms, roomRules } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, handleError, ok, parsePagination, requireRoles } from "@/lib/http";
import { roomSchema } from "@/lib/validations";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const { page, pageSize, offset } = parsePagination(sp);
    const q = sp.get("q")?.trim();
    const buildingId = sp.get("buildingId");
    const status = sp.get("status");
    const floor = sp.get("floor");
    const conditions = [];
    if (q) conditions.push(or(ilike(rooms.name, `%${q}%`), ilike(rooms.code, `%${q}%`))!);
    if (buildingId) conditions.push(eq(rooms.buildingId, buildingId));
    if (status) conditions.push(eq(rooms.status, status as never));
    if (floor) conditions.push(eq(rooms.floor, Number(floor)));
    const rows = await db
      .select({
        room: rooms,
        buildingName: buildings.name,
        buildingCode: buildings.code,
        rulesCount: sql<number>`(SELECT count(*)::int FROM room_rules rr WHERE rr.room_id = ${rooms.id})`,
      })
      .from(rooms)
      .innerJoin(buildings, eq(rooms.buildingId, buildings.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(buildings.name), asc(rooms.floor), asc(rooms.name))
      .limit(pageSize)
      .offset(offset);
    const [countRow] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(rooms)
      .where(conditions.length ? and(...conditions) : undefined);
    return ok({ items: rows, total: countRow?.c ?? 0, page, pageSize });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles(ADMIN_ROLES as never);
    if ("status" in auth) return auth;
    const body = roomSchema.parse(await req.json());
    const [created] = await db
      .insert(rooms)
      .values({
        buildingId: body.buildingId,
        code: body.code.toUpperCase(),
        name: body.name,
        floor: body.floor,
        capacity: body.capacity,
        facilities: body.facilities,
        photoUrl: body.photoUrl || null,
        status: body.status,
        operationalStart: body.operationalStart,
        operationalEnd: body.operationalEnd,
        isLab: body.isLab,
        requiresLabApproval: body.requiresLabApproval,
        allowedRoles: body.allowedRoles,
        description: body.description ?? null,
      })
      .returning();
    await audit(auth.user, "ROOM_CREATE", "room", created.id, body);
    return ok({ item: created }, 201);
  } catch (e) {
    return handleError(e);
  }
}
