import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { buildings, roomBlackoutDates, roomBookingSlots, roomBookings, roomRules, rooms } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, ok, requireRoles } from "@/lib/http";
import { roomSchema, roomRuleSchema, blackoutSchema } from "@/lib/validations";
import { desc } from "drizzle-orm";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const [row] = await db
      .select({ room: rooms, buildingName: buildings.name, buildingCode: buildings.code })
      .from(rooms)
      .innerJoin(buildings, eq(rooms.buildingId, buildings.id))
      .where(eq(rooms.id, id))
      .limit(1);
    if (!row) return err("Ruangan tidak ditemukan", 404);
    const rules = await db.select().from(roomRules).where(eq(roomRules.roomId, id));
    const blackouts = await db
      .select()
      .from(roomBlackoutDates)
      .where(eq(roomBlackoutDates.roomId, id))
      .orderBy(desc(roomBlackoutDates.startDate));
    return ok({ ...row, rules, blackouts });
  } catch (e) {
    return handleError(e);
  }
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireRoles(ADMIN_ROLES as never);
    if ("status" in auth) return auth;
    const body = roomSchema.partial().parse(await req.json());
    const [r] = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
    if (!r) return err("Ruangan tidak ditemukan", 404);
    await db
      .update(rooms)
      .set({
        ...body,
        code: body.code ? body.code.toUpperCase() : undefined,
        updatedAt: new Date(),
      })
      .where(eq(rooms.id, id));
    await audit(auth.user, "ROOM_UPDATE", "room", id, body);
    return ok({ message: "Ruangan diperbarui" });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireRoles(["SUPER_ADMIN"]);
    if ("status" in auth) return auth;
    // cek tidak ada slot aktif
    const active = await db
      .select({ id: roomBookingSlots.id })
      .from(roomBookingSlots)
      .where(eq(roomBookingSlots.roomId, id))
      .limit(1);
    if (active.length) return err("Ruangan masih memiliki jadwal aktif dan tidak dapat dihapus", 409);
    await db.delete(rooms).where(eq(rooms.id, id));
    await audit(auth.user, "ROOM_DELETE", "room", id, {});
    return ok({ message: "Ruangan dihapus" });
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/v1/rooms/[id]/rules — tambah aturan ruangan; POST /api/v1/rooms/[id]/blackouts — blokir jadwal
export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const auth = await requireRoles(ADMIN_ROLES as never);
    if ("status" in auth) return auth;
    const url = new URL(req.url);
    const action = url.pathname.split("/").pop();
    if (action === "rules") {
      const body = roomRuleSchema.parse({ ...(await req.json()), roomId: id });
      const [rule] = await db.insert(roomRules).values({ ...body, roomId: id }).returning();
      await audit(auth.user, "ROOM_RULE_CREATE", "room", id, body);
      return ok({ item: rule }, 201);
    }
    if (action === "blackouts") {
      const body = blackoutSchema.parse(await req.json());
      const [b] = await db
        .insert(roomBlackoutDates)
        .values({ roomId: id, startDate: body.startDate, endDate: body.endDate, reason: body.reason, createdBy: auth.user.id })
        .returning();
      await audit(auth.user, "ROOM_BLACKOUT_CREATE", "room", id, body);
      return ok({ item: b }, 201);
    }
    return err("Endpoint tidak dikenal", 404);
  } catch (e) {
    return handleError(e);
  }
}
