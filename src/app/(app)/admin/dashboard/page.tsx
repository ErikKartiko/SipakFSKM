"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, Clock, CheckCircle2, XCircle, DoorOpen, ListChecks, Wallet } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Spinner, ErrorState } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BarChartCard, PieChartCard } from "@/components/charts";
import { formatIDR, formatDateTime } from "@/lib/utils";
import { REQUEST_STATUS_LABELS } from "@/lib/constants";

type Data = {
  counts: Record<string, number>;
  perBulan: Array<{ bulan: string; total: number }>;
  perJenis: Array<{ jenis: string; total: number }>;
  perStatus: Array<{ status: string; total: number }>;
  topRooms: Array<{ ruangan: string; total: number }>;
  tasks: Record<string, number>;
  budget: { totalEstimasi: string; totalDiajukan: string; totalDisetujui: string };
  recent: Array<{ id: string; requestNumber: string; title: string | null; status: string; applicantName: string; updatedAt: string }>;
  roomsTotal: number;
  bookingsPending: number;
};

export default function AdminDashboardPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/admin/dashboard")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setData(d.data);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <ErrorState message={error} onRetry={() => location.reload()} />;
  if (!data) return <Spinner label="Memuat dashboard admin..." />;

  const c = data.counts;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard Admin</h1>
          <p className="text-sm text-slate-500">Monitoring seluruh pengajuan, ruangan, tugas, dan anggaran.</p>
        </div>
        <Link href="/admin/pengajuan?queue=menunggu">
          <Button>
            <Clock className="h-4 w-4" /> Antrian Verifikasi ({c.menunggu ?? 0})
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total Pengajuan" value={c.total ?? 0} icon={ClipboardList} />
        <StatCard label="Menunggu Verifikasi" value={c.menunggu ?? 0} icon={Clock} tone="amber" />
        <StatCard label="Perlu Revisi" value={c.revisi ?? 0} icon={Clock} tone="amber" />
        <StatCard label="Disetujui" value={c.disetujui ?? 0} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Ditolak" value={c.ditolak ?? 0} icon={XCircle} tone="red" />
        <StatCard label="Selesai" value={c.selesai ?? 0} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Total Ruangan" value={data.roomsTotal} icon={DoorOpen} />
        <StatCard label="Booking Menunggu" value={data.bookingsPending} icon={Clock} tone="amber" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <BarChartCard title="Pengajuan 12 Bulan Terakhir" data={data.perBulan} xKey="bulan" bars={[{ key: "total", name: "Pengajuan" }]} />
        <PieChartCard title="Distribusi Status" data={data.perStatus.map((s) => ({ name: REQUEST_STATUS_LABELS[s.status as keyof typeof REQUEST_STATUS_LABELS] ?? s.status, value: s.total }))} nameKey="name" valueKey="value" />
        <PieChartCard title="Jenis Pengajuan" data={data.perJenis.map((s) => ({ name: s.jenis.replaceAll("_", " "), value: s.total }))} nameKey="name" valueKey="value" />
        <BarChartCard title="Ruangan Paling Sering Dipinjam" data={data.topRooms} xKey="ruangan" bars={[{ key: "total", name: "Peminjaman", color: "#336da3" }]} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Pengajuan Terbaru"
            action={
              <Link href="/admin/pengajuan">
                <Button size="sm" variant="outline">
                  Semua
                </Button>
              </Link>
            }
          />
          <CardBody className="space-y-2">
            {data.recent.map((r) => (
              <Link key={r.id} href={`/admin/pengajuan/${r.id}`} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 hover:bg-slate-50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">{r.title ?? r.requestNumber}</p>
                  <p className="text-xs text-slate-500">
                    {r.requestNumber} · {r.applicantName} · {formatDateTime(r.updatedAt)}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </Link>
            ))}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Ringkasan Anggaran & Tugas" />
          <CardBody className="space-y-3 text-sm">
            <div className="flex items-center gap-2 rounded-xl bg-navy-50 p-3">
              <Wallet className="h-5 w-5 text-navy-700" />
              <div>
                <p className="text-xs text-slate-500">Total diajukan / disetujui</p>
                <p className="font-bold text-slate-900">
                  {formatIDR(data.budget.totalDiajukan)} / {formatIDR(data.budget.totalDisetujui)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-3">
              <ListChecks className="h-5 w-5 text-slate-600" />
              <div>
                <p className="text-xs text-slate-500">Tugas internal</p>
                <p className="font-bold text-slate-900">
                  {data.tasks.pending ?? 0} menunggu · {data.tasks.berjalan ?? 0} berjalan · {data.tasks.selesai ?? 0} selesai
                </p>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
