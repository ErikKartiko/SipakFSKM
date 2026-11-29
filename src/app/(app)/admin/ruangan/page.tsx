"use client";

import { useCallback, useEffect, useState } from "react";
import { DoorOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table, Th, Td } from "@/components/ui/table";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

type Room = {
  room: { id: string; code: string; name: string; floor: number; capacity: number; status: string; isLab: boolean; requiresLabApproval: boolean; facilities: string[]; operationalStart: string | null; operationalEnd: string | null; description: string | null };
  buildingName: string;
};
type Building = { id: string; name: string };

const emptyForm = {
  buildingId: "",
  code: "",
  name: "",
  floor: 1,
  capacity: 20,
  facilities: "",
  status: "ACTIVE",
  operationalStart: "07:00",
  operationalEnd: "21:00",
  isLab: false,
  requiresLabApproval: false,
  description: "",
};

export default function AdminRuanganPage() {
  const toast = useToast();
  const [items, setItems] = useState<Room[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Room["room"] | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [blackoutOpen, setBlackoutOpen] = useState<string | null>(null);
  const [blackout, setBlackout] = useState({ startDate: "", endDate: "", reason: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rRes, bRes] = await Promise.all([fetch("/api/v1/rooms?pageSize=100"), fetch("/api/v1/buildings")]);
      const r = await rRes.json();
      if (!r.ok) throw new Error(r.error);
      setItems(r.data.items);
      const b = await bRes.json();
      if (b.ok) setBuildings(b.data.items);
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
      const res = await fetch(editing ? `/api/v1/rooms/${editing.id}` : "/api/v1/rooms", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          facilities: form.facilities.split(",").map((s) => s.trim()).filter(Boolean),
          floor: Number(form.floor),
          capacity: Number(form.capacity),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Tersimpan", message: d.data.message ?? "Data ruangan diperbarui" });
      setOpen(false);
      setEditing(null);
      setForm({ ...emptyForm });
      await load();
    } catch (e) {
      toast({ type: "error", title: "Gagal", message: e instanceof Error ? e.message : "Kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Hapus ruangan ini?")) return;
    const res = await fetch(`/api/v1/rooms/${id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) return toast({ type: "error", title: "Gagal menghapus", message: d.error });
    toast({ type: "success", title: "Dihapus" });
    await load();
  };

  const addBlackout = async () => {
    if (!blackoutOpen) return;
    const res = await fetch(`/api/v1/rooms/${blackoutOpen}/blackouts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(blackout),
    });
    const d = await res.json();
    if (!res.ok) return toast({ type: "error", title: "Gagal", message: d.error });
    toast({ type: "success", title: "Blokir jadwal ditambahkan" });
    setBlackoutOpen(null);
    setBlackout({ startDate: "", endDate: "", reason: "" });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Master Ruangan</h1>
          <p className="text-sm text-slate-500">Kelola ruangan, kapasitas, fasilitas, status, aturan, dan jadwal pemeliharaan.</p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setForm({ ...emptyForm, buildingId: buildings[0]?.id ?? "" });
            setOpen(true);
          }}
        >
          <Plus className="h-4 w-4" /> Tambah Ruangan
        </Button>
      </div>
      <Card>
        <CardHeader title="Daftar Ruangan" />
        <CardBody>
          {loading ? (
            <Spinner />
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : items.length === 0 ? (
            <EmptyState title="Belum ada ruangan" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Kode</Th>
                  <Th>Nama</Th>
                  <Th>Gedung</Th>
                  <Th>Lt.</Th>
                  <Th>Kapasitas</Th>
                  <Th>Fasilitas</Th>
                  <Th>Status</Th>
                  <Th>Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {items.map(({ room, buildingName }) => (
                  <tr key={room.id} className="hover:bg-slate-50">
                    <Td className="font-mono text-xs font-semibold">{room.code}</Td>
                    <Td className="font-medium">
                      {room.name}
                      {room.isLab && <Badge className="ml-1 bg-violet-50 text-violet-700 border-violet-200">Lab</Badge>}
                    </Td>
                    <Td className="text-xs">{buildingName}</Td>
                    <Td>{room.floor}</Td>
                    <Td>{room.capacity}</Td>
                    <Td className="max-w-48 truncate text-xs">{room.facilities.join(", ") || "-"}</Td>
                    <Td><StatusBadge status={room.status} /></Td>
                    <Td>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditing(room);
                            setForm({
                              buildingId: buildings.find((b) => b.name === buildingName)?.id ?? "",
                              code: room.code,
                              name: room.name,
                              floor: room.floor,
                              capacity: room.capacity,
                              facilities: room.facilities.join(", "),
                              status: room.status,
                              operationalStart: room.operationalStart ?? "07:00",
                              operationalEnd: room.operationalEnd ?? "21:00",
                              isLab: room.isLab,
                              requiresLabApproval: room.requiresLabApproval,
                              description: room.description ?? "",
                            });
                            setOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setBlackoutOpen(room.id)} title="Blokir jadwal pemeliharaan">
                          <DoorOpen className="h-3.5 w-3.5 text-amber-600" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => void remove(room.id)}>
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
        title={editing ? "Ubah Ruangan" : "Tambah Ruangan"}
        wide
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={save} loading={saving}>Simpan</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label required>Gedung</Label>
            <Select value={form.buildingId} onChange={(e) => setForm({ ...form, buildingId: e.target.value })}>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label required>Kode</Label>
            <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <Label required>Nama Ruangan</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>Lantai</Label>
            <Input type="number" min={0} value={form.floor} onChange={(e) => setForm({ ...form, floor: Number(e.target.value) })} />
          </div>
          <div>
            <Label required>Kapasitas (orang)</Label>
            <Input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
          </div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="ACTIVE">Aktif</option>
              <option value="MAINTENANCE">Pemeliharaan</option>
              <option value="INACTIVE">Nonaktif</option>
            </Select>
          </div>
          <div>
            <Label>Jam Operasional</Label>
            <div className="flex items-center gap-1">
              <Input type="time" value={form.operationalStart} onChange={(e) => setForm({ ...form, operationalStart: e.target.value })} />
              <span>-</span>
              <Input type="time" value={form.operationalEnd} onChange={(e) => setForm({ ...form, operationalEnd: e.target.value })} />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Label>Fasilitas (pisahkan dengan koma)</Label>
            <Input value={form.facilities} onChange={(e) => setForm({ ...form, facilities: e.target.value })} placeholder="AC, Proyektor, WiFi" />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.isLab} onChange={(e) => setForm({ ...form, isLab: e.target.checked })} />
            Ruang laboratorium
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.requiresLabApproval} onChange={(e) => setForm({ ...form, requiresLabApproval: e.target.checked })} />
            Memerlukan izin kepala laboratorium
          </label>
          <div className="sm:col-span-2">
            <Label>Deskripsi</Label>
            <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </div>
      </Modal>

      <Modal
        open={blackoutOpen !== null}
        onClose={() => setBlackoutOpen(null)}
        title="Blokir Jadwal Pemeliharaan"
        footer={
          <>
            <Button variant="outline" onClick={() => setBlackoutOpen(null)}>Batal</Button>
            <Button onClick={addBlackout}>Simpan Blokir</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label required>Tanggal Mulai</Label>
              <Input type="date" value={blackout.startDate} onChange={(e) => setBlackout({ ...blackout, startDate: e.target.value })} />
            </div>
            <div>
              <Label required>Tanggal Selesai</Label>
              <Input type="date" value={blackout.endDate} onChange={(e) => setBlackout({ ...blackout, endDate: e.target.value })} />
            </div>
          </div>
          <div>
            <Label required>Alasan</Label>
            <Input value={blackout.reason} onChange={(e) => setBlackout({ ...blackout, reason: e.target.value })} placeholder="cth: Pemeliharaan AC tahunan" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
