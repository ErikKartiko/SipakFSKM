"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Table, Th, Td } from "@/components/ui/table";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";

type Settings = {
  emailWhitelistDomains: string[];
  minDaysWithTor: number;
  minDaysMeeting: number;
  maxFileSizeMb: number;
  appName: string;
  facultyName: string;
};
type Holiday = { id: string; date: string; name: string; type: string };

export default function AdminPengaturanPage() {
  const toast = useToast();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [newHoliday, setNewHoliday] = useState({ date: "", name: "", type: "NASIONAL" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, hRes] = await Promise.all([fetch("/api/v1/settings"), fetch("/api/v1/holidays")]);
      const s = await sRes.json();
      if (!s.ok) throw new Error(s.error);
      setSettings(s.data.settings);
      const h = await hRes.json();
      if (h.ok) setHolidays(h.data.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v1/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Pengaturan tersimpan" });
    } catch (e) {
      toast({ type: "error", title: "Gagal", message: e instanceof Error ? e.message : "Kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  const addHoliday = async () => {
    const res = await fetch("/api/v1/holidays", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newHoliday),
    });
    const d = await res.json();
    if (!res.ok) return toast({ type: "error", title: "Gagal", message: d.error });
    toast({ type: "success", title: "Hari libur ditambahkan" });
    setNewHoliday({ date: "", name: "", type: "NASIONAL" });
    await load();
  };

  const delHoliday = async (id: string) => {
    await fetch(`/api/v1/holidays?id=${id}`, { method: "DELETE" });
    await load();
  };

  if (loading) return <Spinner label="Memuat pengaturan..." />;
  if (error || !settings) return <ErrorState message={error ?? "Gagal"} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pengaturan Sistem</h1>
        <p className="text-sm text-slate-500">Konfigurasi oleh Super Admin: whitelist email, aturan tenggat, dan hari libur.</p>
      </div>

      <Card>
        <CardHeader title="Aturan Bisnis & Whitelist" />
        <CardBody className="space-y-4">
          <div>
            <Label>Domain Email yang Diizinkan Registrasi (pisahkan dengan koma)</Label>
            <Input
              value={settings.emailWhitelistDomains.join(", ")}
              onChange={(e) => setSettings({ ...settings, emailWhitelistDomains: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
              placeholder="unej.ac.id"
            />
            <p className="mt-1 text-xs text-slate-400">Kosongkan untuk menonaktifkan registrasi mandiri (akun dibuat admin).</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label>Minimal hari kerja (dengan TOR)</Label>
              <Input type="number" min={0} value={settings.minDaysWithTor} onChange={(e) => setSettings({ ...settings, minDaysWithTor: Number(e.target.value) })} />
            </div>
            <div>
              <Label>Minimal hari kerja (rapat)</Label>
              <Input type="number" min={0} value={settings.minDaysMeeting} onChange={(e) => setSettings({ ...settings, minDaysMeeting: Number(e.target.value) })} />
            </div>
            <div>
              <Label>Ukuran Maksimal File (MB)</Label>
              <Input type="number" min={1} value={settings.maxFileSizeMb} onChange={(e) => setSettings({ ...settings, maxFileSizeMb: Number(e.target.value) })} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Nama Aplikasi</Label>
              <Input value={settings.appName} onChange={(e) => setSettings({ ...settings, appName: e.target.value })} />
            </div>
            <div>
              <Label>Nama Fakultas</Label>
              <Input value={settings.facultyName} onChange={(e) => setSettings({ ...settings, facultyName: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={save} loading={saving}>
              <Save className="h-4 w-4" /> Simpan Pengaturan
            </Button>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Kalender Hari Libur" description="Hari libur tidak dihitung sebagai hari kerja dalam aturan tenggat" />
        <CardBody className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <Label>Tanggal</Label>
              <Input type="date" value={newHoliday.date} onChange={(e) => setNewHoliday({ ...newHoliday, date: e.target.value })} className="w-44" />
            </div>
            <div>
              <Label>Nama</Label>
              <Input value={newHoliday.name} onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })} placeholder="cth: Hari Raya Idul Fitri" className="w-64" />
            </div>
            <Button onClick={addHoliday} disabled={!newHoliday.date || !newHoliday.name}>
              <Plus className="h-4 w-4" /> Tambah
            </Button>
          </div>
          {holidays.length === 0 ? (
            <EmptyState title="Belum ada hari libur terdaftar" />
          ) : (
            <Table>
              <thead><tr><Th>Tanggal</Th><Th>Nama</Th><Th>Jenis</Th><Th>Aksi</Th></tr></thead>
              <tbody>
                {holidays.map((h) => (
                  <tr key={h.id}>
                    <Td className="text-xs font-medium">{formatDate(new Date(`${h.date}T00:00:00+07:00`))}</Td>
                    <Td>{h.name}</Td>
                    <Td className="text-xs">{h.type}</Td>
                    <Td><Button size="sm" variant="ghost" onClick={() => void delHoliday(h.id)}><Trash2 className="h-3.5 w-3.5 text-red-500" /></Button></Td>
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
