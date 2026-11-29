"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table, Th, Td } from "@/components/ui/table";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { formatIDR, formatDateTime } from "@/lib/utils";
import { FUND_STATUS_LABELS, FUND_STATUSES, REQUEST_STATUS_LABELS } from "@/lib/constants";

type Row = {
  requestNumber: string;
  title: string | null;
  status: string;
  applicantName: string;
  createdAt: string;
  budget: {
    fundingSource: string | null;
    fundStatus: string;
    estimatedAmount: string;
    requestedAmount: string;
    approvedAmount: string | null;
    notes: string | null;
  };
};
type Detail = Row & { requestId: string };

export default function AdminAnggaranPage() {
  const toast = useToast();
  const [items, setItems] = useState<Row[]>([]);
  const [agg, setAgg] = useState<{ totalEstimasi: string; totalDiajukan: string; totalDisetujui: string; jumlah: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState<Detail | null>(null);
  const [form, setForm] = useState({ fundingSource: "", fundStatus: "UNKNOWN", estimatedAmount: 0, requestedAmount: 0, approvedAmount: "" as string | number, notes: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/reports/budget?pageSize=100");
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      const list = (d.data.items as Array<Record<string, unknown>>).map((it) => ({
        requestNumber: String(it.requestNumber),
        title: it.title as string | null,
        status: String(it.status),
        applicantName: String(it.applicantName),
        createdAt: String(it.createdAt),
        requestId: (it.budget as { requestId: string }).requestId,
        budget: it.budget as Row["budget"],
      }));
      setItems(list);
      setAgg(d.data.aggregate);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openEdit = (r: Detail) => {
    setEdit(r);
    setForm({
      fundingSource: r.budget.fundingSource ?? "",
      fundStatus: r.budget.fundStatus,
      estimatedAmount: Number(r.budget.estimatedAmount ?? 0),
      requestedAmount: Number(r.budget.requestedAmount ?? 0),
      approvedAmount: r.budget.approvedAmount ?? "",
      notes: r.budget.notes ?? "",
    });
  };

  const save = async () => {
    if (!edit) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/requests/${edit.requestId}/budget`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fundingSource: form.fundingSource,
          fundStatus: form.fundStatus,
          estimatedAmount: form.estimatedAmount,
          requestedAmount: form.requestedAmount,
          approvedAmount: form.approvedAmount === "" ? null : Number(form.approvedAmount),
          notes: form.notes,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Anggaran diperbarui", message: d.data.message });
      setEdit(null);
      await load();
    } catch (e) {
      toast({ type: "error", title: "Gagal", message: e instanceof Error ? e.message : "Kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Anggaran</h1>
        <p className="text-sm text-slate-500">
          Kelola estimasi, pengajuan, dan persetujuan anggaran. Hanya admin yang dapat mengubah status persetujuan dana.
        </p>
      </div>

      {agg && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Card className="p-4"><p className="text-xs uppercase text-slate-500">Total Estimasi</p><p className="text-xl font-bold">{formatIDR(agg.totalEstimasi)}</p></Card>
          <Card className="p-4"><p className="text-xs uppercase text-slate-500">Total Diajukan</p><p className="text-xl font-bold">{formatIDR(agg.totalDiajukan)}</p></Card>
          <Card className="p-4"><p className="text-xs uppercase text-slate-500">Total Disetujui</p><p className="text-xl font-bold text-emerald-700">{formatIDR(agg.totalDisetujui)}</p></Card>
        </div>
      )}

      <Card>
        <CardHeader title={`Daftar Anggaran (${items.length})`} />
        <CardBody>
          {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={load} /> : items.length === 0 ? <EmptyState title="Belum ada data anggaran" /> : (
            <Table>
              <thead>
                <tr>
                  <Th>Nomor</Th><Th>Kegiatan</Th><Th>Pengusul</Th><Th>Sumber Dana</Th><Th>Status Dana</Th>
                  <Th>Estimasi</Th><Th>Diajukan</Th><Th>Disetujui</Th><Th>Status Pengajuan</Th><Th>Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.requestNumber} className="hover:bg-slate-50">
                    <Td className="font-mono text-xs font-semibold">{r.requestNumber}</Td>
                    <Td><Link href={`/admin/pengajuan/${(r as Detail).requestId}`} className="font-medium text-navy-700 hover:underline">{r.title ?? "—"}</Link></Td>
                    <Td className="text-xs">{r.applicantName}</Td>
                    <Td className="text-xs">{r.budget.fundingSource ?? "-"}</Td>
                    <Td><span className="text-xs font-medium">{FUND_STATUS_LABELS[r.budget.fundStatus as keyof typeof FUND_STATUS_LABELS] ?? r.budget.fundStatus}</span></Td>
                    <Td className="text-xs">{formatIDR(r.budget.estimatedAmount)}</Td>
                    <Td className="text-xs">{formatIDR(r.budget.requestedAmount)}</Td>
                    <Td className="text-xs font-semibold text-emerald-700">{r.budget.approvedAmount ? formatIDR(r.budget.approvedAmount) : "-"}</Td>
                    <Td><StatusBadge status={r.status} /></Td>
                    <Td><Button size="sm" variant="outline" onClick={() => openEdit(r as Detail)}><Wallet className="h-3.5 w-3.5" /> Kelola</Button></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      <Modal
        open={edit !== null}
        onClose={() => setEdit(null)}
        title={`Kelola Anggaran — ${edit?.requestNumber ?? ""}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setEdit(null)}>Batal</Button>
            <Button onClick={save} loading={saving}>Simpan</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <Label>Sumber Pendanaan</Label>
            <Input value={form.fundingSource} onChange={(e) => setForm({ ...form, fundingSource: e.target.value })} />
          </div>
          <div>
            <Label>Status Dana</Label>
            <Select value={form.fundStatus} onChange={(e) => setForm({ ...form, fundStatus: e.target.value })}>
              {FUND_STATUSES.map((s) => <option key={s} value={s}>{FUND_STATUS_LABELS[s]}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label>Estimasi (Rp)</Label>
              <Input type="number" min={0} value={form.estimatedAmount} onChange={(e) => setForm({ ...form, estimatedAmount: Number(e.target.value) })} />
            </div>
            <div>
              <Label>Diajukan (Rp)</Label>
              <Input type="number" min={0} value={form.requestedAmount} onChange={(e) => setForm({ ...form, requestedAmount: Number(e.target.value) })} />
            </div>
            <div>
              <Label>Disetujui (Rp)</Label>
              <Input type="number" min={0} value={form.approvedAmount} onChange={(e) => setForm({ ...form, approvedAmount: e.target.value === "" ? "" : Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <Label>Catatan</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
