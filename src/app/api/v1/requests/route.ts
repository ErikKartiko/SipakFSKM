import { NextRequest } from "next/server";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { requests, users, roomBookings, rooms, roles, userRoles } from "@/db/schema";
import { ADMIN_ROLES, type RequestStatus, type RequestType } from "@/lib/constants";
import { audit, err, handleError, ok, parsePagination, requireUser } from "@/lib/http";
import { requestSchema } from "@/lib/validations";
import { upsertRequest, canAccessRequest } from "@/lib/request-service";
import { checkLeadTime, needsActivity, needsRoom } from "@/lib/workflow";
import { notifyUser } from "@/lib/notify";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const sp = req.nextUrl.searchParams;
    const { page, pageSize, offset } = parsePagination(sp);
    const status = sp.get("status");
    const type = sp.get("type");
    const q = sp.get("q")?.trim();
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));

    const conditions = [];
    if (!isAdmin) conditions.push(eq(requests.createdBy, user.id));
    if (status) conditions.push(eq(requests.status, status as RequestStatus));
    if (type) conditions.push(eq(requests.type, type as RequestType));
    if (q)
      conditions.push(
        or(ilike(requests.requestNumber, `%${q}%`), ilike(requests.title, `%${q}%`), ilike(requests.applicantName, `%${q}%`))!,
      );

    const rows = await db
      .select({
        id: requests.id,
        requestNumber: requests.requestNumber,
        type: requests.type,
        status: requests.status,
        title: requests.title,
        participantCount: requests.participantCount,
        applicantName: requests.applicantName,
        isDraft: requests.isDraft,
        createdAt: requests.createdAt,
        submittedAt: requests.submittedAt,
        updatedAt: requests.updatedAt,
        creatorName: users.fullName,
      })
      .from(requests)
      .leftJoin(users, eq(requests.createdBy, users.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(requests.createdAt))
      .limit(pageSize)
      .offset(offset);

    const [countRow] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(requests)
      .where(conditions.length ? and(...conditions) : undefined);

    // info ruangan untuk tiap pengajuan
    const ids = rows.map((r) => r.id);
    let roomInfo: Record<string, Array<{ roomName: string; roomCode: string; date: string; start: string; end: string }>> = {};
    if (ids.length) {
      const bs = await db
        .select({
          requestId: roomBookings.requestId,
          roomName: rooms.name,
          roomCode: rooms.code,
          date: roomBookings.bookingDate,
          start: roomBookings.startTime,
          end: roomBookings.endTime,
        })
        .from(roomBookings)
        .innerJoin(rooms, eq(roomBookings.roomId, rooms.id))
        .where(inArray(roomBookings.requestId, ids));
      for (const b of bs) {
        (roomInfo[b.requestId] ??= []).push({
          roomName: b.roomName,
          roomCode: b.roomCode,
          date: b.date,
          start: b.start,
          end: b.end,
        });
      }
    }

    return ok({
      items: rows.map((r) => ({ ...r, rooms: roomInfo[r.id] ?? [] })),
      total: countRow?.c ?? 0,
      page,
      pageSize,
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const body = requestSchema.parse(await req.json());

    // Validasi bisnis sisi server
    if (needsActivity(body.type)) {
      if (!body.title?.trim()) return err("Nama kegiatan wajib diisi", 422);
      if (!body.scheduleDate) return err("Tanggal kegiatan wajib diisi", 422);
      if (!body.startTime || !body.endTime) return err("Jam mulai dan selesai wajib diisi", 422);
      if (body.startTime >= body.endTime) return err("Jam selesai harus lebih besar dari jam mulai", 422);
      if (body.scheduleEndDate && body.scheduleEndDate < body.scheduleDate)
        return err("Tanggal selesai tidak boleh sebelum tanggal mulai", 422);
    }
    if (needsRoom(body.type)) {
      if (!body.bookings.length) return err("Peminjaman ruangan wajib memilih minimal satu ruangan", 422);
    }
    // Aturan tenggat waktu (hari kerja, kecuali ada pengecualian admin — di sini hanya submit yang dicek)
    if (!body.isDraft && needsActivity(body.type) && body.scheduleDate) {
      const hasTor = body.requirements?.some((r) => r.key === "TOR") || false;
      const lead = await checkLeadTime({
        scheduleDate: body.scheduleDate,
        activityType: body.activityType,
        hasTor,
      });
      if (!lead.ok) return err(lead.reason ?? "Tenggat waktu pengajuan belum terpenuhi", 422, { leadTime: lead });
    }

    const result = await upsertRequest(body, user);
    await audit(user, body.isDraft ? "REQUEST_DRAFT_SAVE" : "REQUEST_CREATE", "request", result.id, {
      number: result.requestNumber,
      type: body.type,
    });
    if (!body.isDraft) {
      await notifyUser(user.id, {
        title: "Pengajuan berhasil dikirim",
        message: `Pengajuan ${result.requestNumber} (${body.title || body.type}) telah dikirim dan menunggu verifikasi admin.`,
        link: `/pengajuan/${result.id}`,
        type: "SUCCESS",
      });
      // notifikasi ke semua admin
      const adminRows = await db
        .select({ userId: userRoles.userId })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(inArray(roles.code, ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"] as never));
      for (const a of adminRows) {
        if (a.userId === user.id) continue;
        await notifyUser(a.userId, {
          title: "Pengajuan baru menunggu verifikasi",
          message: `${result.requestNumber} oleh ${user.fullName} menunggu verifikasi.`,
          link: `/admin/pengajuan/${result.id}`,
          type: "INFO",
        });
      }
    }
    return ok({ id: result.id, requestNumber: result.requestNumber }, body.isDraft ? 200 : 201);
  } catch (e) {
    return handleError(e);
  }
}
