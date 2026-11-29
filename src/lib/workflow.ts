import { db } from "@/db";
import { holidays, systemSettings } from "@/db/schema";
import type { RequestStatus, RequestType } from "./constants";

// Transisi status yang diizinkan
export const TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  DRAFT: ["SUBMITTED", "CANCELLED"],
  SUBMITTED: ["ADMIN_REVIEW", "REVISION_REQUIRED", "REJECTED", "CANCELLED"],
  ADMIN_REVIEW: ["REVISION_REQUIRED", "VERIFIED", "WAITING_BUDGET", "WAITING_ROOM", "REJECTED", "CANCELLED"],
  REVISION_REQUIRED: ["SUBMITTED", "CANCELLED"],
  VERIFIED: ["WAITING_BUDGET", "WAITING_ROOM", "APPROVED", "REJECTED", "CANCELLED"],
  WAITING_BUDGET: ["APPROVED", "VERIFIED", "REJECTED", "CANCELLED"],
  WAITING_ROOM: ["APPROVED", "VERIFIED", "REJECTED", "CANCELLED"],
  APPROVED: ["READY", "IN_PROGRESS", "REJECTED", "CANCELLED"],
  READY: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "REPORT_PENDING"],
  COMPLETED: ["REPORT_PENDING", "CLOSED"],
  REPORT_PENDING: ["CLOSED", "COMPLETED"],
  CLOSED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function canTransition(from: RequestStatus, to: RequestStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function needsRoom(type: RequestType): boolean {
  return type === "ROOM_ONLY" || type === "EVENT_AND_ROOM";
}

export function needsActivity(type: RequestType): boolean {
  return type === "EVENT_ONLY" || type === "EVENT_AND_ROOM";
}

export async function getSettings() {
  const rows = await db.select().from(systemSettings);
  const map: Record<string, unknown> = {};
  for (const r of rows) map[r.key] = r.value;
  return {
    emailWhitelistDomains: (map.emailWhitelistDomains as string[] | undefined) ?? ["unej.ac.id"],
    minDaysWithTor: Number(map.minDaysWithTor ?? 5),
    minDaysMeeting: Number(map.minDaysMeeting ?? 3),
    maxFileSizeMb: Number(map.maxFileSizeMb ?? 10),
    appName: (map.appName as string | undefined) ?? "SIPAK FASILKOM",
    facultyName:
      (map.facultyName as string | undefined) ?? "Fakultas Ilmu Komputer Universitas Jember",
  };
}

export function isWorkingDay(d: Date, holidaySet: Set<string>): boolean {
  const day = d.getDay(); // 0 Minggu, 6 Sabtu
  if (day === 0 || day === 6) return false;
  const iso = d.toISOString().slice(0, 10);
  return !holidaySet.has(iso);
}

/** Menghitung jumlah hari kerja antara dua tanggal (exclude start, include end) dalam zona Asia/Jakarta. */
export function workingDaysBetween(fromISO: string, toISO: string, holidaySet: Set<string>): number {
  const [fy, fm, fd] = fromISO.split("-").map(Number);
  const [ty, tm, td] = toISO.split("-").map(Number);
  const cur = new Date(Date.UTC(fy, fm - 1, fd));
  const end = new Date(Date.UTC(ty, tm - 1, td));
  let count = 0;
  while (cur < end) {
    cur.setUTCDate(cur.getUTCDate() + 1);
    const iso = cur.toISOString().slice(0, 10);
    const dow = cur.getUTCDay();
    if (dow !== 0 && dow !== 6 && !holidaySet.has(iso)) count++;
  }
  return count;
}

export async function getHolidaySet(): Promise<Set<string>> {
  const rows = await db.select({ date: holidays.date }).from(holidays);
  return new Set(rows.map((r) => r.date));
}

export type LeadTimeResult = {
  ok: boolean;
  requiredDays: number;
  workingDaysLeft: number;
  reason?: string;
};

/**
 * Aturan: pengajuan dengan TOR >= minDaysWithTor hari kerja, rapat >= minDaysMeeting hari kerja.
 * Pengecualian darurat hanya oleh admin (urgentException + alasan tercatat).
 */
export async function checkLeadTime(opts: {
  scheduleDate: string;
  activityType?: string | null;
  hasTor: boolean;
  urgentException?: boolean;
}): Promise<LeadTimeResult> {
  const settings = await getSettings();
  const holidaySet = await getHolidaySet();
  const today = new Date();
  const todayISO = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(today);
  const required = opts.hasTor
    ? settings.minDaysWithTor
    : opts.activityType === "RAPAT"
      ? settings.minDaysMeeting
      : settings.minDaysWithTor;
  const left = workingDaysBetween(todayISO, opts.scheduleDate, holidaySet);
  if (opts.urgentException) {
    return { ok: true, requiredDays: required, workingDaysLeft: left };
  }
  if (left < required) {
    return {
      ok: false,
      requiredDays: required,
      workingDaysLeft: left,
      reason: `Pengajuan minimal ${required} hari kerja sebelum pelaksanaan (tersisa ${left} hari kerja). Pengecualian hanya dapat diberikan admin dengan alasan tercatat.`,
    };
  }
  return { ok: true, requiredDays: required, workingDaysLeft: left };
}
