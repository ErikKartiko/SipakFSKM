"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Building2, DoorOpen, Users, ShieldAlert } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Spinner, ErrorState } from "@/components/ui/feedback";
import { formatDate } from "@/lib/utils";

type RoomDetail = {
  room: {
    id: string;
    code: string;
    name: string;
    floor: number;
    capacity: number;
    facilities: string[];
    status: string;
    isLab: boolean;
    requiresLabApproval: boolean;
    operationalStart: string | null;
    operationalEnd: string | null;
    description: string | null;
    allowedRoles: string[];
  };
  buildingName: string;
  buildingCode: string;
  rules: Array<{ id: string; minDaysBefore: number | null; maxHoursPerBooking: number | null; maxAdvanceDays: number | null; requiresApproval: boolean; description: string | null }>;
  blackouts: Array<{ id: string; startDate: string; endDate: string; reason: string }>;
};

export default function RuanganDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<RoomDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/v1/rooms/${id}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setData(d.data);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <ErrorState message={error} />;
  if (!data) return <Spinner label="Memuat ruangan..." />;

  const { room } = data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/ruangan">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" /> Kembali
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{room.name}</h1>
            <p className="text-sm text-slate-500">
              <Building2 className="mr-1 inline h-4 w-4" />
              {data.buildingName} · Lantai {room.floor} · Kode {room.code}
            </p>
          </div>
        </div>
        <StatusBadge status={room.status} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Informasi Ruangan" />
          <CardBody className="space-y-3 text-sm">
            <div className="flex h-36 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-800 to-navy-600 text-white">
              <DoorOpen className="h-14 w-14" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Info label="Kapasitas" value={`${room.capacity} orang`} icon={<Users className="h-4 w-4" />} />
              <Info label="Jam Operasional" value={`${room.operationalStart ?? "07:00"}–${room.operationalEnd ?? "21:00"} WIB`} />
              <Info label="Jenis" value={room.isLab ? "Laboratorium" : "Ruang umum/kelas"} />
              <Info
                label="Persetujuan khusus"
                value={room.requiresLabApproval ? "Ya — diperlukan izin kepala laboratorium" : "Tidak"}
                icon={room.requiresLabApproval ? <ShieldAlert className="h-4 w-4 text-amber-600" /> : undefined}
              />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-400">Fasilitas</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {room.facilities.length === 0 && <span className="text-slate-400">-</span>}
                {room.facilities.map((f) => (
                  <Badge key={f} className="bg-navy-50 text-navy-700 border-navy-100">
                    {f}
                  </Badge>
                ))}
              </div>
            </div>
            {room.description && (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">Deskripsi</p>
                <p className="mt-1 text-slate-700">{room.description}</p>
              </div>
            )}
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Aturan Peminjaman" />
            <CardBody className="space-y-2 text-sm">
              {data.rules.length === 0 ? (
                <p className="text-slate-400">Belum ada aturan khusus (mengikuti aturan umum fakultas).</p>
              ) : (
                data.rules.map((r) => (
                  <div key={r.id} className="rounded-lg border border-slate-100 p-2">
                    <p className="font-medium text-slate-700">{r.description ?? "Aturan"}</p>
                    <p className="text-xs text-slate-500">
                      {r.minDaysBefore != null && `Minimal ${r.minDaysBefore} hari sebelum · `}
                      {r.maxHoursPerBooking != null && `Maks ${r.maxHoursPerBooking} jam per peminjaman · `}
                      {r.maxAdvanceDays != null && `Maks diajukan ${r.maxAdvanceDays} hari ke depan · `}
                      {r.requiresApproval ? "Perlu persetujuan" : "Tanpa persetujuan"}
                    </p>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Jadwal Pemeliharaan / Blokir" />
            <CardBody className="space-y-2 text-sm">
              {data.blackouts.length === 0 ? (
                <p className="text-slate-400">Tidak ada jadwal blokir.</p>
              ) : (
                data.blackouts.map((b) => (
                  <p key={b.id} className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                    {formatDate(b.startDate)} – {formatDate(b.endDate)}: {b.reason}
                  </p>
                ))
              )}
            </CardBody>
          </Card>
          <Link href={`/kalender?room=${room.id}`}>
            <Button className="w-full">Lihat Ketersediaan di Kalender</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-100 p-3">
      <p className="text-xs font-semibold uppercase text-slate-400">{label}</p>
      <p className="mt-0.5 flex items-center gap-1.5 font-medium text-slate-800">
        {icon}
        {value}
      </p>
    </div>
  );
}
