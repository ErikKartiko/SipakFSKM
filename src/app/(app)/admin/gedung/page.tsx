"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table, Th, Td } from "@/components/ui/table";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

type Building = { id: string; code: string; name: string; description: string | null; floors: number; isActive: boolean; createdAt: string };

export default function AdminGedungPage() {
  const toast = useToast();
  const [items, setItems] = useState<Building[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Building | null>(null);
  const [form, setForm] = useState({ code: "", name: "", description: "", floors: 1 });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/buildings");
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      setItems(d.data.items);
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
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/v1/buildings/${editing.id}` : "/api/v1/buildings", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Tersimpan", message: d.data.message ?? "Data gedung diperbarui" });
      setOpen(false);
      setEditing(null);
      await load();
    } catch (e) {
      toast({ type: "error", title: "Gagal", message: e instanceof Error ? e.message : "Kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Hapus gedung ini? Ruangan di dalamnya ikut terhapus.")) return;
    const res = await fetch(`/api/v1/buildings/${id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) return toast({ type: "error", title: "Gagal menghapus", message: d.error });
    toast({ type: "success", title: "Dihapus" });
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Master Gedung</h1>
          <p className="text-sm text-slate-500">Kelola data gedung fakultas (dapat ditambah tanpa mengubah kode).</p>
        </div>
        <Button onClick={() => { setEditing(null); setForm({ code: "", name: "", description: "", floors: 1 }); setOpen(true); }}>
          <Plus className="h-4 w-4" /> Tambah Gedung
        </Button>
      </div>
      <Card>
        <CardHeader title="Daftar Gedung" />
        <CardBody>
          {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={load} /> : items.length === 0 ? <EmptyState title="Belum ada gedung" /> : (
            <Table>
              <thead><tr><Th>Kode</Th><Th>Nama</Th><Th>Jumlah Lantai</Th><Th>Deskripsi</Th><Th>Dibuat</Th><Th>Aksi</Th></tr></thead>
              <tbody>
                {items.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <Td className="font-mono font-semibold">{b.code}</Td>
                    <Td className="font-medium">{b.name}</Td>
                    <Td>{b.floors}</Td>
                    <Td className="max-w-64 truncate text-xs">{b.description ?? "-"}</Td>
                    <Td className="text-xs">{formatDateTime(b.createdAt)}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" onClick={() => { setEditing(b); setForm({ code: b.code, name: b.name, description: b.description ?? "", floors: b.floors }); setOpen(true); }}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => void remove(b.id)}>
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </Button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Ubah Gedung" : "Tambah Gedung"}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={save} loading={saving}>Simpan</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <Label required>Kode</Label>
            <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="cth: GEDUNG_BARU" />
          </div>
          <div>
            <Label required>Nama Gedung</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>Jumlah Lantai</Label>
            <Input type="number" min={1} value={form.floors} onChange={(e) => setForm({ ...form, floors: Number(e.target.value) })} />
          </div>
          <div>
            <Label>Deskripsi</Label>
            <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
