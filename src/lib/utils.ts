import { TZ } from "./constants";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

const dateFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const dateTimeFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const timeFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "-";
  return dateFmt.format(date); // DD-MM-YYYY
}

export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "-";
  return dateTimeFmt.format(date).replace(/\./g, ":") + " WIB";
}

export function formatTime(d: Date | string | null | undefined): string {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "-";
  return timeFmt.format(date).replace(/\./g, ":") + " WIB";
}

export function formatIDR(n: number | string | null | undefined): string {
  if (n === null || n === undefined || n === "") return "Rp 0";
  const num = typeof n === "string" ? Number(n) : n;
  if (Number.isNaN(num)) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function toISODate(d: Date): string {
  // tanggal pada zona Asia/Jakarta dalam format YYYY-MM-DD
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  return parts; // en-CA menghasilkan YYYY-MM-DD
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Menggabungkan tanggal (YYYY-MM-DD) + jam (HH:mm) menjadi Date UTC yang merepresentasikan waktu Asia/Jakarta tsb. */
export function jakartaToUTC(dateISO: string, timeHHmm: string): Date {
  // Asia/Jakarta = UTC+7 (tanpa DST)
  const [y, m, d] = dateISO.split("-").map(Number);
  const [hh, mm] = timeHHmm.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh - 7, mm, 0));
}

export function utcToJakartaISODate(d: Date): string {
  return toISODate(d);
}

export function safeJson<T>(v: unknown, fallback: T): T {
  return (v ?? fallback) as T;
}
