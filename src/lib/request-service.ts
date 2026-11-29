import { db } from "@/db";
import {
  activities,
  activityRequirements,
  approvals,
  budgets,
  documents,
  requests,
  roomBookingSlots,
  roomBookings,
  rooms,
  requestComments,
} from "@/db/schema";
import { and, eq, gt, lt, ne, or, sql } from "drizzle-orm";
import type { RequestStatus } from "./constants";
import { jakartaToUTC } from "./utils";
import type { RequestInput } from "./validations";
import { needsActivity, needsRoom } from "./workflow";
import type { SessionUser } from "./auth";
import { audit } from "./http";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Nomor registrasi atomik: SIPAK/TAHUN/NNNNN via PostgreSQL sequence di dalam transaksi. */
export async function generateRequestNumber(tx: Tx): Promise<string> {
  const year = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric" }).format(
    new Date(),
  );
  // sequence per tahun dibuat saat bootstrap: sipak_req_seq_<year>
  const seqName = `sipak_req_seq_${year}`;
  const res = await tx.execute(sql.raw(`SELECT nextval('${seqName}') AS seq`));
  const seq = Number((res.rows[0] as { seq: number | string }).seq);
  return `SIPAK/${year}/${String(seq).padStart(5, "0")}`;
}

export async function logApproval(
  tx: Tx,
  opts: {
    requestId: string;
    actorId: string;
    action: string;
    note?: string | null;
    fromStatus: RequestStatus | null;
    toStatus: RequestStatus | null;
  },
) {
  await tx.insert(approvals).values({
    requestId: opts.requestId,
    actorId: opts.actorId,
    action: opts.action,
    note: opts.note ?? null,
    fromStatus: opts.fromStatus,
    toStatus: opts.toStatus,
  });
}

/** Membuat atau memperbarui request + relasi dalam satu transaksi (atomic). */
export async function upsertRequest(input: RequestInput, user: SessionUser, requestId?: string) {
  const wantRoom = needsRoom(input.type);
  const wantActivity = needsActivity(input.type);

  return await db.transaction(async (tx) => {
    let id = requestId;
    let number: string | null = null;
    let prevStatus: RequestStatus = "DRAFT";

    if (id) {
      const [existing] = await tx.select().from(requests).where(eq(requests.id, id)).limit(1);
      if (!existing) throw new Error("Pengajuan tidak ditemukan");
      if (existing.createdBy !== user.id) throw new Error("Anda tidak berhak mengubah pengajuan ini");
      prevStatus = existing.status;
      number = existing.requestNumber;
      const oldBookings = await tx.select().from(roomBookings).where(eq(roomBookings.requestId, id));
      for (const b of oldBookings) {
        await tx.delete(roomBookingSlots).where(eq(roomBookingSlots.bookingId, b.id));
      }
      await tx.delete(roomBookings).where(eq(roomBookings.requestId, id));
      await tx.delete(activities).where(eq(activities.requestId, id));
      await tx.delete(budgets).where(eq(budgets.requestId, id));
      await tx.delete(activityRequirements).where(eq(activityRequirements.requestId, id));
      await tx
        .update(requests)
        .set({
          type: input.type,
          title: input.title || null,
          description: input.description || null,
          participantCount: input.participantCount ?? null,
          applicantName: input.applicantName,
          applicantNipNim: input.applicantNipNim || null,
          applicantEmail: input.applicantEmail || null,
          applicantPhone: input.applicantPhone || null,
          applicantProdi: input.applicantProdi || null,
          applicantUnit: input.applicantUnit || null,
          picName: input.picName || null,
          picContact: input.picContact || null,
          payload: input as unknown as Record<string, unknown>,
          isDraft: input.isDraft,
          updatedAt: new Date(),
        })
        .where(eq(requests.id, id));
    } else {
      number = await generateRequestNumber(tx);
      const [created] = await tx
        .insert(requests)
        .values({
          requestNumber: number,
          type: input.type,
          status: input.isDraft ? "DRAFT" : "SUBMITTED",
          title: input.title || null,
          description: input.description || null,
          participantCount: input.participantCount ?? null,
          applicantName: input.applicantName,
          applicantNipNim: input.applicantNipNim || null,
          applicantEmail: input.applicantEmail || null,
          applicantPhone: input.applicantPhone || null,
          applicantProdi: input.applicantProdi || null,
          applicantUnit: input.applicantUnit || null,
          picName: input.picName || null,
          picContact: input.picContact || null,
          payload: input as unknown as Record<string, unknown>,
          isDraft: input.isDraft,
          createdBy: user.id,
          submittedAt: input.isDraft ? null : new Date(),
        })
        .returning({ id: requests.id });
      id = created.id;
      if (!input.isDraft) {
        await logApproval(tx, {
          requestId: id,
          actorId: user.id,
          action: "SUBMIT",
          fromStatus: "DRAFT",
          toStatus: "SUBMITTED",
        });
      }
    }

    if (wantActivity) {
      await tx.insert(activities).values({
        requestId: id,
        activityType: (input.activityType ?? "RAPAT") as never,
        organizer: input.organizer || null,
        purpose: input.purpose || null,
        targetAudience: input.targetAudience || null,
        participantCount: input.participantCount ?? null,
        speakerName: input.speakerName || null,
        speakerStatus: input.speakerStatus ? (input.speakerStatus as never) : null,
        scheduleDate: input.scheduleDate || null,
        scheduleEndDate: input.scheduleEndDate || null,
        startTime: input.startTime || null,
        endTime: input.endTime || null,
        prepDate: input.prepDate || null,
        scheduleNotes: input.scheduleNotes || null,
        extraNotes: input.extraNotes || null,
      });
    }

    if (wantRoom) {
      for (const b of input.bookings) {
        const [room] = await tx
          .select()
          .from(rooms)
          .where(eq(rooms.id, b.roomId))
          .limit(1)
          .for("update");
        if (!room) throw new Error("Ruangan tidak ditemukan");
        if (room.status !== "ACTIVE")
          throw new Error(`Ruangan "${room.name}" sedang tidak dapat dipinjam (${room.status})`);
        if (b.startTime >= b.endTime) throw new Error("Jam selesai harus lebih besar dari jam mulai");
        const pc = b.participantCount ?? input.participantCount ?? 0;
        if (pc > room.capacity) {
          throw new Error(
            `Kapasitas ruangan "${room.name}" (${room.capacity} orang) tidak mencukupi untuk ${pc} peserta`,
          );
        }
        const startAt = jakartaToUTC(b.bookingDate, b.startTime);
        const endAt = jakartaToUTC(b.bookingDate, b.endTime);
        const overlap = await tx
          .select({ id: roomBookingSlots.id })
          .from(roomBookingSlots)
          .innerJoin(roomBookings, eq(roomBookingSlots.bookingId, roomBookings.id))
          .where(
            and(
              eq(roomBookingSlots.roomId, b.roomId),
              eq(roomBookingSlots.status, "HELD"),
              ne(roomBookings.status, "REJECTED"),
              ne(roomBookings.status, "CANCELLED"),
              lt(roomBookingSlots.startAt, endAt),
              gt(roomBookingSlots.endAt, startAt),
            ),
          )
          .limit(1);
        if (overlap.length) {
          throw new Error(
            `Bentrok jadwal: ruangan "${room.name}" sudah dipesan pada ${b.bookingDate} ${b.startTime}-${b.endTime}`,
          );
        }
        const [booking] = await tx
          .insert(roomBookings)
          .values({
            requestId: id,
            roomId: b.roomId,
            bookingDate: b.bookingDate,
            startTime: b.startTime,
            endTime: b.endTime,
            purpose: b.purpose || null,
            facilityNeeds: b.facilityNeeds || null,
            participantCount: pc || null,
            status: "PENDING",
            createdBy: user.id,
          })
          .returning({ id: roomBookings.id });
        // slot ditahan saat masih menunggu verifikasi; exclusion constraint mencegah double-booking
        await tx.insert(roomBookingSlots).values({
          bookingId: booking.id,
          roomId: b.roomId,
          startAt,
          endAt,
          status: "HELD",
        });
      }
    }

    if (wantActivity) {
      await tx.insert(budgets).values({
        requestId: id,
        fundingSource: input.fundingSource || null,
        fundStatus: (input.fundStatus ?? "UNKNOWN") as never,
        estimatedAmount: String(input.estimatedAmount ?? 0),
        requestedAmount: String(input.requestedAmount ?? 0),
        notes: input.budgetNotes || null,
      });
      if (input.requirements.length) {
        await tx.insert(activityRequirements).values({
          requestId: id,
          items: input.requirements.map((r) => ({
            key: r.key,
            label: r.label,
            quantity: r.quantity ?? null,
            detail: (r.detail ?? {}) as Record<string, unknown>,
          })),
        });
      }
    }

    return { id, requestNumber: number, fromStatus: prevStatus };
  });
}

/** Melepas slot HELD milik semua booking pada request (dipakai saat reject/cancel). */
export async function releaseSlots(requestId: string) {
  await db.transaction(async (tx) => {
    const bs = await tx.select().from(roomBookings).where(eq(roomBookings.requestId, requestId));
    for (const b of bs) {
      await tx
        .update(roomBookingSlots)
        .set({ status: "RELEASED" })
        .where(eq(roomBookingSlots.bookingId, b.id));
    }
  });
}

export async function getRequestDetail(id: string, opts?: { includeInternalComments?: boolean }) {
  const [req] = await db.select().from(requests).where(eq(requests.id, id)).limit(1);
  if (!req) return null;
  const [act] = await db.select().from(activities).where(eq(activities.requestId, id)).limit(1);
  const bookings = await db
    .select({
      booking: roomBookings,
      roomName: rooms.name,
      roomCode: rooms.code,
      capacity: rooms.capacity,
      buildingName: sql<string>`b.name`,
    })
    .from(roomBookings)
    .innerJoin(rooms, eq(roomBookings.roomId, rooms.id))
    .innerJoin(sql`buildings b`, sql`b.id = ${rooms.buildingId}`)
    .where(eq(roomBookings.requestId, id));
  const [budget] = await db.select().from(budgets).where(eq(budgets.requestId, id)).limit(1);
  const [reqs] = await db
    .select()
    .from(activityRequirements)
    .where(eq(activityRequirements.requestId, id))
    .limit(1);
  const docs = await db
    .select()
    .from(documents)
    .where(eq(documents.requestId, id))
    .orderBy(documents.createdAt);
  const timeline = await db
    .select({
      approval: approvals,
      actorName: sql<string>`u.full_name`,
      actorEmail: sql<string>`u.email`,
    })
    .from(approvals)
    .innerJoin(sql`users u`, sql`u.id = ${approvals.actorId}`)
    .where(eq(approvals.requestId, id))
    .orderBy(approvals.createdAt);
  const commentWhere = opts?.includeInternalComments
    ? eq(requestComments.requestId, id)
    : and(eq(requestComments.requestId, id), or(eq(requestComments.isInternal, false)));
  const comments = await db
    .select({
      comment: requestComments,
      authorName: sql<string>`u.full_name`,
      authorEmail: sql<string>`u.email`,
    })
    .from(requestComments)
    .innerJoin(sql`users u`, sql`u.id = ${requestComments.authorId}`)
    .where(commentWhere as never)
    .orderBy(requestComments.createdAt);
  return {
    req,
    activity: act ?? null,
    bookings,
    budget: budget ?? null,
    requirements: reqs ?? null,
    documents: docs,
    timeline,
    comments,
  };
}

export async function canAccessRequest(
  user: SessionUser,
  requestId: string,
  adminRoles: string[],
): Promise<boolean> {
  const [req] = await db
    .select({ createdBy: requests.createdBy })
    .from(requests)
    .where(eq(requests.id, requestId))
    .limit(1);
  if (!req) return false;
  if (req.createdBy === user.id) return true;
  return user.roles.some((r) => adminRoles.includes(r));
}

export { audit };
