"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, LayoutGrid, List, CalendarRange } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";

type EventItem = {
  slotId: string;
  bookingId: string;
  roomId: string;
  roomName: string;
  roomCode: string;
  buildingName: string;
  startAt: string;
  endAt: string;
  bookingStatus: string;
  requestId: string;
  requestNumber: string;
  title: string | null;
  applicantName: string;
};
type RoomOpt = { id: string; name: string; code: string; buildingName: string; capacity: number; status: string };
type Blackout = { id: string; roomId: string | null; startDate: string; endDate: string; reason: string };

type View = "month" | "week" | "list";

const MONTH_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const DAY_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function toJakarta(d: Date) {
  return new Date(d.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
}
function isoJakarta(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function RoomCalendar({ admin = false }: { admin?: boolean }) {
  const [view, setView] = useState<View>("month");
  const [cursor, setCursor] = useState(() => toJakarta(new Date()));
  const [roomId, setRoomId] = useState("");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [rooms, setRooms] = useState<RoomOpt[]>([]);
  const [blackouts, setBlackouts] = useState<Blackout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const range = useMemo(() => {
    const c = cursor;
    if (view === "month") {
      const from = new Date(c.getFullYear(), c.getMonth(), 1);
      const to = new Date(c.getFullYear(), c.getMonth() + 1, 0);
      return { from: isoJakarta(from), to: isoJakarta(to) };
    }
    if (view === "week") {
      const day = c.getDay();
      const diff = (day + 6) % 7; // mulai Senin
      const from = new Date(c.getFullYear(), c.getMonth(), c.getDate() - diff);
      const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 6);
      return { from: isoJakarta(from), to: isoJakarta(to) };
    }
    const from = new Date(c.getFullYear(), c.getMonth(), 1);
    const to = new Date(c.getFullYear(), c.getMonth() + 1, 0);
    return { from: isoJakarta(from), to: isoJakarta(to) };
  }, [cursor, view]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const p = new URLSearchParams({ from: range.from, to: range.to });
      if (roomId) p.set("roomId", roomId);
      const res = await fetch(`/api/v1/rooms/calendar?${p}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setEvents(d.data.events);
      setRooms(d.data.rooms);
      setBlackouts(d.data.blackouts);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat kalender");
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to, roomId]);

  useEffect(() => {
    void load();
  }, [load]);

  const nav = (dir: 1 | -1) => {
    const c = new Date(cursor);
    if (view === "month") c.setMonth(c.getMonth() + dir);
    else c.setDate(c.getDate() + dir * 7);
    setCursor(c);
  };

  const days: Date[] = useMemo(() => {
    if (view === "list") return [];
    const out: Date[] = [];
    const cur = new Date(range.from + "T00:00:00+07:00");
    const end = new Date(range.to + "T00:00:00+07:00");
    while (cur <= end) {
      out.push(new Date(cur));
      cur.setDate(cur.getDate() + 1);
    }
    return out;
  }, [range, view]);

  const eventsOn = (iso: string) =>
    events.filter((e) => isoJakarta(toJakarta(new Date(e.startAt))) === iso && (!roomId || e.roomId === roomId));

  const monthGrid = useMemo(() => {
    if (view !== "month") return [];
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const startOffset = (first.getDay() + 6) % 7; // Senin = 0
    const cells: Array<Date | null> = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    for (let d = 1; d <= last; d++) cells.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [cursor, view]);

  const title =
    view === "month"
      ? `${MONTH_ID[cursor.getMonth()]} ${cursor.getFullYear()}`
      : view === "week"
        ? `${formatDate(range.from)} — ${formatDate(range.to)}`
        : `Daftar ${MONTH_ID[cursor.getMonth()]} ${cursor.getFullYear()}`;

  return (
    <Card>
      <CardBody className="space-y-4 p-4 lg:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => nav(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setCursor(toJakarta(new Date()))}>
              Hari Ini
            </Button>
            <Button size="sm" variant="outline" onClick={() => nav(1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <span className="ml-1 text-sm font-bold text-slate-800">{title}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={roomId} onChange={(e) => setRoomId(e.target.value)} className="w-56">
              <option value="">Semua Ruangan</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.buildingName} — {r.name}
                </option>
              ))}
            </Select>
            <div className="flex rounded-xl border border-slate-200 p-0.5">
              {(
                [
                  ["month", LayoutGrid, "Bulan"],
                  ["week", CalendarRange, "Minggu"],
                  ["list", List, "Daftar"],
                ] as Array<[View, typeof LayoutGrid, string]>
              ).map(([v, Icon, label]) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={cn(
                    "flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium",
                    view === v ? "bg-navy-800 text-white" : "text-slate-600 hover:bg-slate-100",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {blackouts.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
            <b>Jadwal pemeliharaan / blokir:</b>{" "}
            {blackouts
              .map((b) => `${b.roomId ? rooms.find((r) => r.id === b.roomId)?.name ?? "Ruangan" : "Semua ruangan"} (${formatDate(b.startDate)}–${formatDate(b.endDate)}): ${b.reason}`)
              .join("; ")}
          </div>
        )}

        {loading ? (
          <Spinner />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : view === "list" ? (
          events.length === 0 ? (
            <EmptyState title="Tidak ada jadwal pada periode ini" />
          ) : (
            <div className="space-y-2">
              {events
                .filter((e) => !roomId || e.roomId === roomId)
                .map((e) => (
                  <Link
                    key={e.slotId}
                    href={admin ? `/admin/pengajuan/${e.requestId}` : `/pengajuan/${e.requestId}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm hover:bg-slate-50"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">
                        {e.roomName} <span className="text-xs font-normal text-slate-400">({e.buildingName})</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDate(e.startAt)} · {new Date(e.startAt).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })}–
                        {new Date(e.endAt).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} WIB · {e.requestNumber} · {e.title ?? e.applicantName}
                      </p>
                    </div>
                    <StatusBadge status={e.bookingStatus} />
                  </Link>
                ))}
            </div>
          )
        ) : (
          <div className={cn("grid gap-1", view === "month" ? "grid-cols-7" : "grid-cols-7")}>
            {DAY_ID.map((d) => (
              <div key={d} className="p-1 text-center text-[11px] font-bold uppercase text-slate-400">
                {d}
              </div>
            ))}
            {(view === "month" ? monthGrid : days.map((d) => d as Date | null)).map((cell, i) => {
              if (!cell)
                return view === "month" ? (
                  <div key={`e${i}`} className="min-h-24 rounded-lg bg-slate-50/50 p-1" />
                ) : null;
              const iso = isoJakarta(cell);
              const evs = eventsOn(iso);
              const today = iso === isoJakarta(toJakarta(new Date()));
              return (
                <div key={iso} className={cn("min-h-24 rounded-lg border p-1", today ? "border-navy-400 bg-navy-50/40" : "border-slate-100 bg-white")}>
                  <p className={cn("px-1 text-xs font-semibold", today ? "text-navy-700" : "text-slate-500")}>{cell.getDate()}</p>
                  <div className="mt-1 space-y-1">
                    {evs.slice(0, view === "month" ? 3 : 99).map((e) => (
                      <Link
                        key={e.slotId}
                        href={admin ? `/admin/pengajuan/${e.requestId}` : `/pengajuan/${e.requestId}`}
                        title={`${e.roomName} ${e.requestNumber}`}
                        className={cn(
                          "block truncate rounded px-1 py-0.5 text-[10px] font-medium",
                          e.bookingStatus === "APPROVED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800",
                        )}
                      >
                        {view === "month" ? e.roomName : `${new Date(e.startAt).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} ${e.roomName}`}
                      </Link>
                    ))}
                    {view === "month" && evs.length > 3 && (
                      <p className="px-1 text-[10px] text-slate-400">+{evs.length - 3} lainnya</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
