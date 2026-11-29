"use client";

import { useCallback, useEffect, useState } from "react";
import { ScrollText } from "lucide-react";
import { DataTable, type Column } from "@/components/data-table";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";

type Row = {
  id: string;
  action: string;
  actorEmail: string | null;
  entityType: string | null;
  entityId: string | null;
  detail: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
};

export default function AdminAuditPage() {
  const columns: Column<Row>[] = [
    { header: "Waktu", render: (r) => <span className="whitespace-nowrap text-xs">{formatDateTime(r.createdAt)}</span> },
    { header: "Aksi", render: (r) => <span className="font-mono text-xs font-semibold text-navy-800">{r.action}</span> },
    { header: "Aktor", render: (r) => <span className="text-xs">{r.actorEmail ?? "-"}</span> },
    { header: "Entitas", render: (r) => <span className="text-xs">{r.entityType ?? "-"}{r.entityId ? ` (${r.entityId.slice(0, 8)}…)` : ""}</span> },
    { header: "Detail", render: (r) => <span className="max-w-72 truncate text-xs text-slate-500">{r.detail ? JSON.stringify(r.detail).slice(0, 120) : "-"}</span> },
    { header: "IP", render: (r) => <span className="text-xs">{r.ip ?? "-"}</span> },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Audit Trail</h1>
        <p className="text-sm text-slate-500">Rekam jejak seluruh aktivitas penting sistem (login, pengajuan, persetujuan, perubahan data).</p>
      </div>
      <Card>
        <CardHeader title="Log Aktivitas" />
        <CardBody>
          <DataTable<Row>
            url="/api/v1/audit"
            columns={columns}
            rowKey={(r) => r.id}
            searchPlaceholder="Cari aksi / aktor..."
            pageSize={15}
            emptyTitle="Belum ada log"
          />
        </CardBody>
      </Card>
    </div>
  );
}
