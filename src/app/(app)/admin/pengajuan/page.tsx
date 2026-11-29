"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { DataTable, type Column } from "@/components/data-table";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";
import { REQUEST_TYPE_LABELS } from "@/lib/constants";

type Row = {
  id: string;
  requestNumber: string;
  type: string;
  status: string;
  title: string | null;
  applicantName: string;
  creatorName: string | null;
  submittedAt: string | null;
  updatedAt: string;
  rooms: string[];
};

function AdminPengajuanContent() {
  const sp = useSearchParams();
  const [status, setStatus] = useState(sp.get("status") ?? (sp.get("queue") === "menunggu" ? "" : ""));
  const [queue, setQueue] = useState(sp.get("queue") === "menunggu" ? "menunggu" : "");
  const [type, setType] = useState("");

  const columns: Column<Row>[] = [
    { header: "Nomor", render: (r) => <Link href={`/admin/pengajuan/${r.id}`} className="font-semibold text-navy-700 hover:underline">{r.requestNumber}</Link> },
    { header: "Judul", render: (r) => <span className="font-medium">{r.title ?? "—"}</span> },
    { header: "Pengusul", render: (r) => <span>{r.applicantName}<span className="block text-xs text-slate-400">{r.creatorName}</span></span> },
    { header: "Jenis", render: (r) => REQUEST_TYPE_LABELS[r.type as keyof typeof REQUEST_TYPE_LABELS] ?? r.type },
    { header: "Ruangan", render: (r) => (r.rooms.length ? <span className="text-xs">{r.rooms.join(", ")}</span> : <span className="text-slate-400">—</span>) },
    { header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { header: "Diperbarui", render: (r) => <span className="text-xs">{formatDateTime(r.updatedAt)}</span> },
    { header: "Aksi", render: (r) => <Link href={`/admin/pengajuan/${r.id}`}><Button size="sm" variant="outline">Verifikasi</Button></Link> },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Semua Pengajuan</h1>
        <p className="text-sm text-slate-500">Verifikasi, revisi, persetujuan, dan penolakan pengajuan.</p>
      </div>
      <Card>
        <CardHeader title="Daftar Pengajuan" />
        <CardBody>
          <div className="mb-3 flex flex-wrap gap-2">
            <Select value={queue} onChange={(e) => { setQueue(e.target.value); setStatus(""); }} className="w-56">
              <option value="">Semua antrian</option>
              <option value="menunggu">Menunggu verifikasi</option>
            </Select>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-56">
              <option value="">Semua Status</option>
              {["SUBMITTED", "ADMIN_REVIEW", "REVISION_REQUIRED", "VERIFIED", "WAITING_BUDGET", "WAITING_ROOM", "APPROVED", "IN_PROGRESS", "COMPLETED", "REPORT_PENDING", "CLOSED", "REJECTED", "CANCELLED"].map((s) => (
                <option key={s} value={s}>{s.replaceAll("_", " ")}</option>
              ))}
            </Select>
            <Select value={type} onChange={(e) => setType(e.target.value)} className="w-64">
              <option value="">Semua Jenis</option>
              <option value="EVENT_ONLY">Kegiatan Saja</option>
              <option value="ROOM_ONLY">Ruangan Saja</option>
              <option value="EVENT_AND_ROOM">Kegiatan & Ruangan</option>
            </Select>
          </div>
          <DataTable<Row>
            url="/api/v1/admin/requests"
            columns={columns}
            rowKey={(r) => r.id}
            searchPlaceholder="Cari nomor / judul / pengusul..."
            extraParams={{ status, type, queue }}
            emptyTitle="Tidak ada pengajuan"
            emptyMessage="Belum ada pengajuan yang sesuai filter."
          />
        </CardBody>
      </Card>
    </div>
  );
}

export default function AdminPengajuanPage() {
  return (
    <Suspense>
      <AdminPengajuanContent />
    </Suspense>
  );
}
