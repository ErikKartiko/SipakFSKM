import { NextRequest } from "next/server";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db } from "@/db";
import { activities, budgets, requests, roomBookings, rooms, buildings, users } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, err, handleError, requireRoles } from "@/lib/http";
import { formatDate, formatIDR } from "@/lib/utils";

const LEADERSHIP = ["LEADERSHIP", "SUPER_ADMIN"];

type Row = Record<string, string | number | null>;

async function fetchActivities(f: { from?: string; to?: string }): Promise<Row[]> {
  const conds = [];
  if (f.from) conds.push(gte(requests.createdAt, new Date(`${f.from}T00:00:00+07:00`)));
  if (f.to) conds.push(lte(requests.createdAt, new Date(`${f.to}T23:59:59+07:00`)));
  const rows = await db
    .select({
      requestNumber: requests.requestNumber,
      type: requests.type,
      status: requests.status,
      title: requests.title,
      activityType: activities.activityType,
      organizer: activities.organizer,
      applicantName: requests.applicantName,
      applicantProdi: requests.applicantProdi,
      scheduleDate: activities.scheduleDate,
      startTime: activities.startTime,
      endTime: activities.endTime,
      participantCount: activities.participantCount,
      speakerName: activities.speakerName,
      createdAt: requests.createdAt,
      creatorName: users.fullName,
    })
    .from(requests)
    .leftJoin(activities, eq(activities.requestId, requests.id))
    .leftJoin(users, eq(requests.createdBy, users.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(requests.createdAt))
    .limit(5000);
  return rows.map((r) => ({
    "Nomor Pengajuan": r.requestNumber,
    "Jenis Pengajuan": r.type,
    Status: r.status,
    "Nama Kegiatan": r.title,
    "Jenis Kegiatan": r.activityType,
    Penyelenggara: r.organizer,
    Pengusul: r.applicantName,
    "Program Studi": r.applicantProdi,
    "Tanggal": r.scheduleDate ? formatDate(new Date(`${r.scheduleDate}T00:00:00+07:00`)) : "-",
    "Jam": r.startTime && r.endTime ? `${r.startTime}-${r.endTime}` : "-",
    "Jumlah Peserta": r.participantCount,
    Narasumber: r.speakerName,
    "Dibuat Pada": r.createdAt ? formatDate(r.createdAt) : "-",
    "Dibuat Oleh": r.creatorName,
  }));
}

async function fetchRooms(f: { from?: string; to?: string }): Promise<Row[]> {
  const conds = [];
  if (f.from) conds.push(gte(roomBookings.bookingDate, f.from));
  if (f.to) conds.push(lte(roomBookings.bookingDate, f.to));
  const rows = await db
    .select({
      requestNumber: requests.requestNumber,
      roomName: rooms.name,
      buildingName: buildings.name,
      bookingDate: roomBookings.bookingDate,
      startTime: roomBookings.startTime,
      endTime: roomBookings.endTime,
      status: roomBookings.status,
      purpose: roomBookings.purpose,
      applicantName: requests.applicantName,
      participantCount: roomBookings.participantCount,
      capacity: rooms.capacity,
    })
    .from(roomBookings)
    .innerJoin(rooms, eq(roomBookings.roomId, rooms.id))
    .innerJoin(buildings, eq(rooms.buildingId, buildings.id))
    .innerJoin(requests, eq(roomBookings.requestId, requests.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(roomBookings.bookingDate))
    .limit(5000);
  return rows.map((r) => ({
    "Nomor Pengajuan": r.requestNumber,
    Gedung: r.buildingName,
    Ruangan: r.roomName,
    Kapasitas: r.capacity,
    Tanggal: r.bookingDate ? formatDate(new Date(`${r.bookingDate}T00:00:00+07:00`)) : "-",
    Jam: `${r.startTime}-${r.endTime}`,
    Status: r.status,
    Tujuan: r.purpose,
    Pemohon: r.applicantName,
    "Jumlah Peserta": r.participantCount,
  }));
}

async function fetchBudget(f: { from?: string; to?: string }): Promise<Row[]> {
  const conds = [];
  if (f.from) conds.push(gte(requests.createdAt, new Date(`${f.from}T00:00:00+07:00`)));
  if (f.to) conds.push(lte(requests.createdAt, new Date(`${f.to}T23:59:59+07:00`)));
  const rows = await db
    .select({
      requestNumber: requests.requestNumber,
      title: requests.title,
      status: requests.status,
      applicantName: requests.applicantName,
      fundingSource: budgets.fundingSource,
      fundStatus: budgets.fundStatus,
      estimatedAmount: budgets.estimatedAmount,
      requestedAmount: budgets.requestedAmount,
      approvedAmount: budgets.approvedAmount,
    })
    .from(budgets)
    .innerJoin(requests, eq(budgets.requestId, requests.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(requests.createdAt))
    .limit(5000);
  return rows.map((r) => ({
    "Nomor Pengajuan": r.requestNumber,
    "Nama Kegiatan": r.title,
    Status: r.status,
    Pengusul: r.applicantName,
    "Sumber Pendanaan": r.fundingSource,
    "Status Dana": r.fundStatus,
    "Estimasi (Rp)": Number(r.estimatedAmount ?? 0),
    "Diajukan (Rp)": Number(r.requestedAmount ?? 0),
    "Disetujui (Rp)": r.approvedAmount === null ? null : Number(r.approvedAmount),
  }));
}

const TITLES: Record<string, string> = {
  activities: "Laporan Rekap Kegiatan",
  rooms: "Laporan Rekap Peminjaman Ruangan",
  budget: "Laporan Rekap Anggaran",
};

async function toXlsx(title: string, rows: Row[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(title.slice(0, 30));
  ws.columns = rows.length
    ? Object.keys(rows[0]).map((k) => ({ header: k, key: k, width: Math.max(14, k.length + 4) }))
    : [{ header: "Data", key: "data", width: 30 }];
  for (const r of rows) ws.addRow(r);
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

async function toPdf(title: string, rows: Row[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([842, 595]); // A4 landscape
  const { width, height } = page.getSize();
  const margin = 36;
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const colWidth = (width - margin * 2) / Math.max(1, cols.length);
  let y = height - margin;
  page.drawText(title, { x: margin, y, size: 16, font: fontBold, color: rgb(0.12, 0.23, 0.37) });
  y -= 12;
  page.drawText(`Dicetak: ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB — SIPAK FASILKOM FASILKOM UNEJ`, {
    x: margin,
    y,
    size: 8,
    font,
    color: rgb(0.4, 0.4, 0.4),
  });
  y -= 18;
  // header
  page.drawRectangle({ x: margin, y: y - 14, width: width - margin * 2, height: 16, color: rgb(0.12, 0.23, 0.37) });
  cols.forEach((c, i) =>
    page.drawText(c.slice(0, 22), {
      x: margin + i * colWidth + 2,
      y: y - 10,
      size: 7,
      font: fontBold,
      color: rgb(1, 1, 1),
    }),
  );
  y -= 18;
  for (const r of rows.slice(0, 200)) {
    if (y < margin + 20) {
      page = doc.addPage([842, 595]);
      y = height - margin;
    }
    cols.forEach((c, i) => {
      const v = r[c];
      const text = v === null || v === undefined ? "-" : String(v);
      page.drawText(text.slice(0, 30), { x: margin + i * colWidth + 2, y, size: 7, font });
    });
    y -= 12;
  }
  return Buffer.from(await doc.save());
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles([...ADMIN_ROLES, ...LEADERSHIP] as never);
    if ("status" in auth) return auth;
    const sp = req.nextUrl.searchParams;
    const type = sp.get("type") ?? "activities";
    const format = sp.get("format") ?? "xlsx";
    const from = sp.get("from") ?? undefined;
    const to = sp.get("to") ?? undefined;
    const f = { from, to };

    let title = TITLES[type] ?? "Laporan SIPAK FASILKOM";
    let rows: Row[] = [];
    if (type === "activities") rows = await fetchActivities(f);
    else if (type === "rooms") rows = await fetchRooms(f);
    else if (type === "budget") {
      rows = await fetchBudget(f);
      // format rupiah untuk PDF, angka polos untuk Excel
      if (format === "pdf") {
        rows = rows.map((r) => ({
          ...r,
          "Estimasi (Rp)": r["Estimasi (Rp)"] ? formatIDR(Number(r["Estimasi (Rp)"])) : "-",
          "Diajukan (Rp)": r["Diajukan (Rp)"] ? formatIDR(Number(r["Diajukan (Rp)"])) : "-",
          "Disetujui (Rp)": r["Disetujui (Rp)"] ? formatIDR(Number(r["Disetujui (Rp)"])) : "-",
        }));
      }
    } else return err("Jenis laporan tidak dikenal (activities|rooms|budget)", 400);

    await audit(auth.user, "REPORT_EXPORT", "report", null, { type, format, rows: rows.length });

    if (format === "pdf") {
      const buf = await toPdf(title, rows);
      return new Response(new Uint8Array(buf), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${title.replace(/\s+/g, "-")}.pdf"`,
        },
      });
    }
    const buf = await toXlsx(title, rows);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${title.replace(/\s+/g, "-")}.xlsx"`,
      },
    });
  } catch (e) {
    return handleError(e);
  }
}

export const runtime = "nodejs";
