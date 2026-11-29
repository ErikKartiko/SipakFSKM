"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileWarning,
  Inbox,
  PlusCircle,
  XCircle,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { formatDate, formatDateTime } from "@/lib/utils";
import { REQUEST_TYPE_LABELS } from "@/lib/constants";

type DashboardData = {
  counts: Record<string, number>;
  upcoming: Array<{
    id: string;
    requestNumber: string;
    title: string | null;
    status: string;
    type: string;
    date: string | null;
    start: string | null;
    end: string | null;
    roomName: string | null;
  }>;
  notifications: Array<{ id: string; title: string; message: string; link: string | null; isRead: boolean; createdAt: string }>;
  unread: number;
  logs: Array<{ id: string; action: string; entityType: string | null; createdAt: string }>;
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/dashboard")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setData(d.data);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <ErrorState message={error} onRetry={() => location.reload()} />;
  if (!data) return <Spinner label="Memuat dashboard..." />;

  const c = data.counts;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">Ringkasan pengajuan kegiatan dan peminjaman sarana Anda.</p>
        </div>
        <Link href="/pengajuan/baru">
          <Button size="lg">
            <PlusCircle className="h-5 w-5" /> Buat Pengajuan Baru
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total Pengajuan" value={c.total ?? 0} icon={ClipboardList} tone="navy" />
        <StatCard label="Menunggu Verifikasi" value={c.menunggu ?? 0} icon={Clock} tone="amber" />
        <StatCard label="Disetujui" value={c.disetujui ?? 0} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Perlu Revisi" value={c.revisi ?? 0} icon={FileWarning} tone="amber" />
        <StatCard label="Ditolak/Dibatalkan" value={c.ditolak ?? 0} icon={XCircle} tone="red" />
        <StatCard label="Draft" value={c.draft ?? 0} icon={Inbox} tone="slate" />
        <StatCard label="Selesai" value={c.selesai ?? 0} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Notifikasi Belum Dibaca" value={data.unread} icon={CalendarClock} tone="navy" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Jadwal Mendatang"
            description="Kegiatan & peminjaman terdekat"
            action={
              <Link href="/kalender">
                <Button variant="outline" size="sm">
                  Lihat Kalender
                </Button>
              </Link>
            }
          />
          <CardBody>
            {data.upcoming.length === 0 ? (
              <EmptyState title="Belum ada jadwal mendatang" message="Pengajuan yang disetujui akan tampil di sini." />
            ) : (
              <div className="space-y-3">
                {data.upcoming.map((u) => (
                  <Link
                    key={u.id}
                    href={`/pengajuan/${u.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{u.title ?? u.requestNumber}</p>
                      <p className="text-xs text-slate-500">
                        {u.requestNumber} · {REQUEST_TYPE_LABELS[u.type as keyof typeof REQUEST_TYPE_LABELS] ?? u.type}
                        {u.date && ` · ${formatDate(new Date(`${u.date}T00:00:00+07:00`))}`}
                        {u.start && u.end && ` ${u.start}–${u.end}`}
                        {u.roomName && ` · ${u.roomName}`}
                      </p>
                    </div>
                    <StatusBadge status={u.status} />
                  </Link>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Notifikasi Terbaru"
            action={
              <Link href="/notifikasi">
                <Button variant="outline" size="sm">
                  Semua
                </Button>
              </Link>
            }
          />
          <CardBody>
            {data.notifications.length === 0 ? (
              <EmptyState title="Belum ada notifikasi" />
            ) : (
              <div className="space-y-3">
                {data.notifications.map((n) => (
                  <Link
                    key={n.id}
                    href={n.link ?? "/notifikasi"}
                    className="block rounded-xl border border-slate-100 p-3 hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-800">{n.title}</p>
                      {!n.isRead && <span className="h-2 w-2 rounded-full bg-navy-600" />}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{n.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                  </Link>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Aktivitas Terakhir" description="Jejak aksi Anda di sistem" />
        <CardBody>
          {data.logs.length === 0 ? (
            <EmptyState title="Belum ada aktivitas" />
          ) : (
            <div className="space-y-2">
              {data.logs.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-3 border-b border-slate-50 pb-2 text-sm">
                  <span className="font-medium text-slate-700">{l.action}</span>
                  <span className="text-xs text-slate-400">{formatDateTime(l.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
