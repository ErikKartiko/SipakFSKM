"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, ShieldCheck, UserCog } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table, Th, Td } from "@/components/ui/table";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";
import { ROLE_LABELS, ROLES, type RoleCode } from "@/lib/constants";

type UserRow = {
  id: string;
  email: string;
  fullName: string;
  nipNim: string | null;
  departmentName: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  roles: string[];
};

export default function AdminPenggunaPage() {
  const toast = useToast();
  const [items, setItems] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleOpen, setRoleOpen] = useState<UserRow | null>(null);
  const [roleSel, setRoleSel] = useState<RoleCode[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ email: "", password: "", fullName: "", nipNim: "", phone: "", roles: ["STUDENT"] as string[] });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const p = new URLSearchParams({ page: String(page), pageSize: "15" });
      if (q) p.set("q", q);
      const res = await fetch(`/api/v1/users?${p}`);
      const d = await res.json();
      if (!d.ok) throw new Error(d.error);
      setItems(d.data.items);
      setTotal(d.data.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat");
    } finally {
      setLoading(false);
    }
  }, [page, q]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
  }, [load]);

  const saveRoles = async () => {
    if (!roleOpen) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/users/${roleOpen.id}/roles`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roles: roleSel }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Role diperbarui", message: `${roleOpen.fullName}: ${roleSel.join(", ")}` });
      setRoleOpen(null);
      await load();
    } catch (e) {
      toast({ type: "error", title: "Gagal", message: e instanceof Error ? e.message : "Kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u: UserRow) => {
    const res = await fetch(`/api/v1/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const d = await res.json();
    if (!res.ok) return toast({ type: "error", title: "Gagal", message: d.error });
    toast({ type: "success", title: u.isActive ? "Akun dinonaktifkan" : "Akun diaktifkan" });
    await load();
  };

  const createUser = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/v1/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Pengguna dibuat", message: form.email });
      setCreateOpen(false);
      setForm({ email: "", password: "", fullName: "", nipNim: "", phone: "", roles: ["STUDENT"] });
      await load();
    } catch (e) {
      toast({ type: "error", title: "Gagal", message: e instanceof Error ? e.message : "Kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manajemen Pengguna</h1>
          <p className="text-sm text-slate-500">Kelola akun, aktivasi, dan role (RBAC). Satu pengguna dapat memiliki lebih dari satu role.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Tambah Pengguna
        </Button>
      </div>
      <Card>
        <CardHeader title="Daftar Pengguna" />
        <CardBody>
          <div className="mb-3 max-w-xs">
            <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Cari nama / email / NIP..." />
          </div>
          {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={load} /> : items.length === 0 ? <EmptyState title="Tidak ada pengguna" /> : (
            <>
              <Table>
                <thead>
                  <tr><Th>Nama</Th><Th>Email</Th><Th>NIP/NIM</Th><Th>Prodi/Unit</Th><Th>Role</Th><Th>Status</Th><Th>Login Terakhir</Th><Th>Aksi</Th></tr>
                </thead>
                <tbody>
                  {items.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <Td className="font-medium">{u.fullName}</Td>
                      <Td className="text-xs">{u.email}</Td>
                      <Td className="text-xs">{u.nipNim ?? "-"}</Td>
                      <Td className="text-xs">{u.departmentName ?? "-"}</Td>
                      <Td>
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => <Badge key={r} className="bg-navy-50 text-navy-800 border-navy-100">{ROLE_LABELS[r as RoleCode] ?? r}</Badge>)}
                        </div>
                      </Td>
                      <Td><Badge className={u.isActive ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}>{u.isActive ? "Aktif" : "Nonaktif"}</Badge></Td>
                      <Td className="text-xs">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "-"}</Td>
                      <Td>
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" onClick={() => { setRoleOpen(u); setRoleSel(u.roles as RoleCode[]); }} title="Atur role">
                            <UserCog className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => void toggleActive(u)} title={u.isActive ? "Nonaktifkan" : "Aktifkan"}>
                            <ShieldCheck className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <Pagination page={page} pageSize={15} total={total} onPage={setPage} />
            </>
          )}
        </CardBody>
      </Card>

      <Modal
        open={roleOpen !== null}
        onClose={() => setRoleOpen(null)}
        title={`Atur Role — ${roleOpen?.fullName ?? ""}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setRoleOpen(null)}>Batal</Button>
            <Button onClick={saveRoles} loading={saving}>Simpan Role</Button>
          </>
        }
      >
        <div className="space-y-2">
          {ROLES.map((r) => (
            <label key={r} className="flex items-center gap-2 rounded-lg border border-slate-100 p-2 text-sm hover:bg-slate-50">
              <input
                type="checkbox"
                checked={roleSel.includes(r)}
                onChange={(e) => setRoleSel((prev) => (e.target.checked ? [...prev, r] : prev.filter((x) => x !== r)))}
              />
              <span className="font-medium">{ROLE_LABELS[r]}</span>
              <span className="text-xs text-slate-400">{r}</span>
            </label>
          ))}
        </div>
      </Modal>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Pengguna"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Batal</Button>
            <Button onClick={createUser} loading={saving}>Buat Akun</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div><Label required>Nama Lengkap</Label><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
          <div><Label required>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>NIP/NIM</Label><Input value={form.nipNim} onChange={(e) => setForm({ ...form, nipNim: e.target.value })} /></div>
            <div><Label>Telepon</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          </div>
          <div><Label required>Password sementara</Label><Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Min. 8 karakter, ada huruf & angka" /></div>
          <div>
            <Label>Role awal</Label>
            <Select value={form.roles[0]} onChange={(e) => setForm({ ...form, roles: [e.target.value] })}>
              {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </Select>
          </div>
        </div>
      </Modal>
    </div>
  );
}
