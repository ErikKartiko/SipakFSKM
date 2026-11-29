"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable, type Column } from "@/components/data-table";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { PlusCircle } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/utils";
import { REQUEST_TYPE_LABELS } from "@/lib/constants";

type Row = {
  id: string;
  requestNumber: string;
  type: string;
  status: string;
  title: string | null;
  applicantName: string;
  isDraft: boolean;
  createdAt: string;
  submittedAt: string | null;
  rooms: Array<{ roomName: string; date: string; start: string; end: string }>;
};

export default function PengajuanSayaPage() {
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const columns: Column<Row>[] = [
    {
      header: "Nomor",
      render: (r) => (
        <Link href={`/pengajuan/${r.id}`} className="font-semibold text-navy-700 hover:underline">
          {r.requestNumber}
        </Link>
      ),
    },
    { header: "Judul / Kegiatan", render: (r) => <span className="font-medium">{r.title ?? "—"}</span> },
    { header: "Jenis", render: (r) => REQUEST_TYPE_LABELS[r.type as keyof typeof REQUEST_TYPE_LABELS] ?? r.type },
    { header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    {
      header: "Ruangan",
      render: (r) =>
        r.rooms.length ? (
          <div className="space-y-0.5 text-xs">
            {r.rooms.map((rm, i) => (
              <p key={i}>
                {rm.roomName} · {formatDate(new Date(`${rm.date}T00:00:00+07:00`))} {rm.start}–{rm.end}
              </p>
            ))}
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    { header: "Dikirim", render: (r) => (r.submittedAt ? formatDateTime(r.submittedAt) : r.isDraft ? "Draft" : formatDateTime(r.createdAt)) },
    {
      header: "Aksi",
      render: (r) => (
        <Link href={`/pengajuan/${r.id}`}>
          <Button size="sm" variant="outline">
            Detail
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pengajuan Saya</h1>
          <p className="text-sm text-slate-500">Seluruh pengajuan kegiatan dan peminjaman ruangan Anda.</p>
        </div>
        <Link href="/pengajuan/baru">
          <Button>
            <PlusCircle className="h-4 w-4" /> Pengajuan Baru
          </Button>
        </Link>
      </div>
      <Card>
        <CardHeader title="Daftar Pengajuan" description="Gunakan filter untuk mempersempit hasil" />
        <CardBody>
          <div className="mb-3 flex flex-wrap gap-2">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-52">
              <option value="">Semua Status</option>
              {["DRAFT", "SUBMITTED", "ADMIN_REVIEW", "REVISION_REQUIRED", "VERIFIED", "WAITING_BUDGET", "WAITING_ROOM", "APPROVED", "READY", "IN_PROGRESS", "COMPLETED", "REPORT_PENDING", "CLOSED", "REJECTED", "CANCELLED"].map((s) => (
                <option key={s} value={s}>
                  {s.replaceAll("_", " ")}
                </option>
              ))}
            </Select>
            <Select value={type} onChange={(e) => setType(e.target.value)} className="w-64">
              <option value="">Semua Jenis</option>
              <option value="EVENT_ONLY">Pengajuan Kegiatan Saja</option>
              <option value="ROOM_ONLY">Peminjaman Ruangan Saja</option>
              <option value="EVENT_AND_ROOM">Kegiatan &amp; Peminjaman Ruangan</option>
            </Select>
          </div>
          <DataTable<Row>
            url="/api/v1/requests"
            columns={columns}
            rowKey={(r) => r.id}
            searchPlaceholder="Cari nomor / judul / nama..."
            extraParams={{ status, type }}
            refreshKey={refreshKey}
            emptyTitle="Belum ada pengajuan"
            emptyMessage="Anda belum membuat pengajuan. Klik tombol Pengajuan Baru untuk memulai."
            emptyAction={
              <Link href="/pengajuan/baru">
                <Button>
                  <PlusCircle className="h-4 w-4" /> Buat Pengajuan
                </Button>
              </Link>
            }
          />
        </CardBody>
      </Card>
    </div>
  );
}
