"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table, Th, Td } from "@/components/ui/table";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatDateTime } from "@/lib/utils";

type Task = {
  task: { id: string; requestId: string | null; title: string; description: string | null; dueDate: string | null; status: string; notes: string | null; createdAt: string };
  requestNumber: string | null;
  picName: string | null;
};
type UserOpt = { id: string; fullName: string; email: string };
type ReqOpt = { id: string; requestNumber: string; title: string | null };

export default function AdminPenugasanPage() {
  const toast = useToast();
  const [items, setItems] = useState<Task[]>([]);
  const [users, setUsers] = useState<UserOpt[]>([]);
  const [reqs, setReqs] = useState<ReqOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Task["task"] | null>(null);
  const [form, setForm] = useState({ requestId: "", title: "", description: "", picUserId: "", dueDate: "", status: "PENDING", notes: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tRes, uRes, rRes] = await Promise.all([
        fetch("/api/v1/admin/tasks?pageSize=100"),
        fetch("/api/v1/users?pageSize=100"),
        fetch("/api/v1/admin/requests?pageSize=100"),
      ]);
      const t = await tRes.json();
      if (!t.ok) throw new Error(t.error);
      setItems(t.data.items);
      const u = await uRes.json();
      if (u.ok) setUsers(u.data.items);
      const r = await rRes.json();
      if (r.ok) setReqs(r.data.items);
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
      const res = await fetch(editing ? `/api/v1/admin/tasks/${editing.id}` : "/api/v1/admin/tasks", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: form.requestId || null,
          title: form.title,
          description: form.description,
          picUserId: form.picUserId || null,
          dueDate: form.dueDate || null,
          status: form.status,
          notes: form.notes,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Tersimpan", message: d.data.message ?? "Tugas diperbarui" });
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
    if (!confirm("Hapus tugas ini?")) return;
    const res = await fetch(`/api/v1/admin/tasks/${id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) return toast({ type: "error", title: "Gagal", message: d.error });
    toast({ type: "success", title: "Dihapus" });
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Penugasan Internal</h1>
          <p className="text-sm text-slate-500">Buat tugas untuk petugas administrasi (cek TOR, surat tugas, konsumsi, dll).</p>
        </div>
        <Button onClick={() => { setEditing(null); setForm({ requestId: "", title: "", description: "", picUserId: "", dueDate: "", status: "PENDING", notes: "" }); setOpen(true); }}>
          <Plus className="h-4 w-4" /> Buat Tugas
        </Button>
      </div>
      <Card>
        <CardHeader title="Daftar Tugas" />
        <CardBody>
          {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={load} /> : items.length === 0 ? <EmptyState title="Belum ada tugas" /> : (
            <Table>
              <thead><tr><Th>Tugas</Th><Th>Pengajuan</Th><Th>PIC</Th><Th>Tenggat</Th><Th>Status</Th><Th>Dibuat</Th><Th>Aksi</Th></tr></thead>
              <tbody>
                {items.map(({ task, requestNumber, picName }) => (
                  <tr key={task.id} className="hover:bg-slate-50">
                    <Td className="font-medium">{task.title}<span className="block text-xs font-normal text-slate-400">{task.description}</span></Td>
                    <Td>{requestNumber ? <Link href={`/admin/pengajuan/${task.requestId}`} className="font-mono text-xs text-navy-700 hover:underline">{requestNumber}</Link> : <span className="text-slate-400">-</span>}</Td>
                    <Td className="text-xs">{picName ?? "-"}</Td>
                    <Td className="text-xs">{task.dueDate ? formatDate(new Date(`${task.dueDate}T00:00:00+07:00`)) : "-"}</Td>
                    <Td><StatusBadge status={task.status === "COMPLETED" ? "APPROVED" : task.status === "IN_PROGRESS" ? "SUBMITTED" : task.status === "CANCELLED" ? "REJECTED" : "WAITING_BUDGET"} /></Td>
                    <Td className="text-xs">{formatDateTime(task.createdAt)}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" onClick={() => { setEditing(task); setForm({ requestId: task.requestId ?? "", title: task.title, description: task.description ?? "", picUserId: "", dueDate: task.dueDate ?? "", status: task.status, notes: task.notes ?? "" }); setOpen(true); }}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => void remove(task.id)}>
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
        title={editing ? "Ubah Tugas" : "Buat Tugas Baru"}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={save} loading={saving}>Simpan</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <Label required>Nama Tugas</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="cth: Periksa TOR kegiatan" />
          </div>
          <div>
            <Label>Terkait Pengajuan</Label>
            <Select value={form.requestId} onChange={(e) => setForm({ ...form, requestId: e.target.value })}>
              <option value="">— Tidak terkait —</option>
              {reqs.map((r) => <option key={r.id} value={r.id}>{r.requestNumber} — {r.title ?? "-"}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>PIC (Petugas)</Label>
              <Select value={form.picUserId} onChange={(e) => setForm({ ...form, picUserId: e.target.value })}>
                <option value="">— Belum ditetapkan —</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
              </Select>
            </div>
            <div>
              <Label>Tenggat</Label>
              <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="PENDING">Pending</option>
              <option value="IN_PROGRESS">Sedang dikerjakan</option>
              <option value="COMPLETED">Selesai</option>
              <option value="CANCELLED">Dibatalkan</option>
            </Select>
          </div>
          <div>
            <Label>Deskripsi / Catatan</Label>
            <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
