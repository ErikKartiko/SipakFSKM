"use client";

import { useEffect, useState } from "react";
import { BarChart3, CheckCircle2, Clock, ClipboardList, DoorOpen, Wallet, XCircle } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { Spinner, ErrorState } from "@/components/ui/feedback";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarChartCard, LineChartCard, PieChartCard } from "@/components/charts";
import { formatIDR } from "@/lib/utils";
import { ACTIVITY_TYPE_LABELS } from "@/lib/constants";

type Data = {
  counts: Record<string, number>;
  perBulan: Array<{ bulan: string; total: number }>;
  perJenis: Array<{ jenis: string; total: number }>;
  penggunaanRuangan: Array<{ ruangan: string; gedung: string; total: number }>;
  anggaran: { total_estimasi: string; total_diajukan: string; total_disetujui: string; jumlah: number };
  anggaranPerBulan: Array<{ bulan: string; disetujui: string; diajukan: string }>;
  perProdi: Array<{ prodi: string; total: number }>;
  penggunaanBulanIni: { total: number };
};

export default function PimpinanPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/leadership/dashboard")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setData(d.data);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <ErrorState message={error} onRetry={() => location.reload()} />;
  if (!data) return <Spinner label="Memuat dashboard pimpinan..." />;

  const c = data.counts;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard Pimpinan</h1>
          <p className="text-sm text-slate-500">Monitoring kegiatan, anggaran, dan penggunaan sarana FASILKOM.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => (window.location.href = "/api/v1/reports/export?type=activities&format=xlsx")}>
            Laporan Kegiatan (.xlsx)
          </Button>
          <Button variant="outline" onClick={() => (window.location.href = "/api/v1/reports/export?type=budget&format=pdf")}>
            Laporan Anggaran (.pdf)
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total Pengajuan" value={c.total_pengajuan ?? 0} icon={ClipboardList} />
        <StatCard label="Menunggu Diproses" value={c.menunggu ?? 0} icon={Clock} tone="amber" />
        <StatCard label="Disetujui" value={c.disetujui ?? 0} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Selesai" value={c.selesai ?? 0} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Bermasalah (ditolak/batal)" value={c.bermasalah ?? 0} icon={XCircle} tone="red" />
        <StatCard label="Penggunaan Ruangan Bulan Ini" value={data.penggunaanBulanIni?.total ?? 0} icon={DoorOpen} />
        <StatCard label="Total Anggaran Disetujui" value={formatIDR(data.anggaran?.total_disetujui)} icon={Wallet} tone="emerald" />
        <StatCard label="Total Diajukan" value={formatIDR(data.anggaran?.total_diajukan)} icon={BarChart3} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <BarChartCard title="Kegiatan per Bulan (12 bulan terakhir)" data={data.perBulan} xKey="bulan" bars={[{ key: "total", name: "Kegiatan" }]} />
        <PieChartCard
          title="Distribusi Jenis Kegiatan"
          data={data.perJenis.map((j) => ({ name: ACTIVITY_TYPE_LABELS[j.jenis] ?? j.jenis, value: j.total }))}
          nameKey="name"
          valueKey="value"
        />
        <BarChartCard title="Ruangan Paling Sering Digunakan" data={data.penggunaanRuangan} xKey="ruangan" bars={[{ key: "total", name: "Peminjaman", color: "#336da3" }]} />
        <LineChartCard
          title="Anggaran per Bulan (Rp)"
          data={data.anggaranPerBulan.map((b) => ({ bulan: b.bulan, diajukan: Number(b.diajukan), disetujui: Number(b.disetujui) }))}
          xKey="bulan"
          lines={[
            { key: "diajukan", name: "Diajukan", color: "#5589bd" },
            { key: "disetujui", name: "Disetujui", color: "#10b981" },
          ]}
        />
      </div>

      <Card>
        <CardHeader title="Kegiatan per Program Studi" />
        <CardBody>
          <BarChartCard title="" data={data.perProdi} xKey="prodi" bars={[{ key: "total", name: "Kegiatan", color: "#265686" }]} />
        </CardBody>
      </Card>
    </div>
  );
}
