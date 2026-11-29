"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Table, Th, Td } from "@/components/ui/table";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatIDR } from "@/lib/utils";
import { REQUEST_STATUS_LABELS } from "@/lib/constants";

type ReportType = "activities" | "rooms" | "budget";

export default function AdminLaporanPage() {
  const toast = useToast();
  const [type, setType] = useState<ReportType>("activities");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const p = new URLSearchParams({ pageSize: "50" });
      if (from) p.set("from", from);
      if (to) p.set("to", to);
      const res = await fetch(`/api/v1/reports/${type}?${p}`);
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      setRows(d.data.items ?? d.data.perRoom ? d.data.items : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat laporan");
    } finally {
      setLoading(false);
    }
  }, [type, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportFile = (format: "xlsx" | "pdf") => {
    const p = new URLSearchParams({ type, format });
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    window.location.href = `/api/v1/reports/export?${p}`;
    toast({ type: "info", title: "Ekspor dimulai", message: `Mengunduh laporan ${type} dalam format ${format.toUpperCase()}...` });
  };

  const columns = rows.length ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Laporan</h1>
        <p className="text-sm text-slate-500">Rekap kegiatan, peminjaman ruangan, dan anggaran — dengan ekspor Excel (.xlsx) dan PDF.</p>
      </div>

      <Card>
        <CardHeader title="Filter & Ekspor" />
        <CardBody>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <Label>Jenis Laporan</Label>
              <Select value={type} onChange={(e) => setType(e.target.value as ReportType)} className="w-64">
                <option value="activities">Rekap Kegiatan</option>
                <option value="rooms">Rekap Peminjaman Ruangan</option>
                <option value="budget">Rekap Anggaran</option>
              </Select>
            </div>
            <div>
              <Label>Dari Tanggal</Label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" />
            </div>
            <div>
              <Label>Sampai Tanggal</Label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" />
            </div>
            <Button variant="outline" onClick={() => exportFile("xlsx")}>
              <FileSpreadsheet className="h-4 w-4" /> Ekspor Excel
            </Button>
            <Button variant="outline" onClick={() => exportFile("pdf")}>
              <FileText className="h-4 w-4" /> Ekspor PDF
            </Button>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={`Pratinjau Laporan (${rows.length} baris)`} />
        <CardBody>
          {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={load} /> : rows.length === 0 ? <EmptyState title="Tidak ada data" message="Ubah filter untuk melihat data lain." /> : (
            <Table>
              <thead>
                <tr>
                  {columns.map((c) => <Th key={c}>{c}</Th>)}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 50).map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    {columns.map((c) => {
                      let v = r[c];
                      if (typeof v === "string" && /Status|status/.test(c)) {
                        const s = String(v);
                        return <Td key={c}><span className="text-xs">{REQUEST_STATUS_LABELS[s as keyof typeof REQUEST_STATUS_LABELS] ?? s}</span></Td>;
                      }
                      if (typeof v === "string" && /\d{4}-\d{2}-\d{2}/.test(v) && v.length >= 10) {
                        v = formatDate(new Date(v.length > 10 ? v : `${v}T00:00:00+07:00`));
                      }
                      if (typeof v === "number" && /\(Rp\)/.test(c)) v = formatIDR(v);
                      return <Td key={c} className="text-xs">{v === null || v === undefined ? "-" : String(v)}</Td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
