"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { profileSchema } from "@/lib/validations";
import type { z } from "zod";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Spinner, ErrorState } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABELS, type RoleCode } from "@/lib/constants";

type FormValues = z.infer<typeof profileSchema>;

export default function ProfilPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<{ id: string; email: string; fullName: string; nipNim: string | null; phone: string | null; departmentId: string | null; departmentName: string | null; roles: RoleCode[] } | null>(null);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(profileSchema) });

  useEffect(() => {
    (async () => {
      try {
        const [meRes, depRes] = await Promise.all([fetch("/api/v1/auth/me"), fetch("/api/v1/departments")]);
        const me = await meRes.json();
        if (!me.ok) throw new Error(me.error);
        setUser(me.data.user);
        reset({
          fullName: me.data.user.fullName,
          nipNim: me.data.user.nipNim ?? "",
          phone: me.data.user.phone ?? "",
          departmentId: me.data.user.departmentId ?? "",
        });
        const deps = await depRes.json();
        if (deps.ok) setDepartments(deps.data.items);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Gagal memuat profil");
      } finally {
        setLoading(false);
      }
    })();
  }, [reset]);

  const onSubmit = async (values: FormValues) => {
    if (!user) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Profil diperbarui", message: d.data.message });
    } catch (e) {
      toast({ type: "error", title: "Gagal menyimpan", message: e instanceof Error ? e.message : "Kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner label="Memuat profil..." />;
  if (error || !user) return <ErrorState message={error ?? "Profil tidak ditemukan"} />;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Profil</h1>
        <p className="text-sm text-slate-500">Kelola data identitas akun Anda.</p>
      </div>
      <Card>
        <CardHeader title="Data Akun" />
        <CardBody>
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-800 text-xl font-bold text-white">
              {user.fullName.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <p className="font-bold text-slate-900">{user.fullName}</p>
              <p className="text-sm text-slate-500">{user.email}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {user.roles.map((r) => (
                  <Badge key={r} className="bg-navy-50 text-navy-800 border-navy-100">
                    {ROLE_LABELS[r]}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label required>Nama Lengkap</Label>
              <Input {...register("fullName")} />
              {errors.fullName && <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>NIP / NIM</Label>
                <Input {...register("nipNim")} />
              </div>
              <div>
                <Label>No. Telepon</Label>
                <Input {...register("phone")} />
              </div>
            </div>
            <div>
              <Label>Program Studi / Unit</Label>
              <Select {...register("departmentId")}>
                <option value="">— Pilih —</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
              {user.departmentName && <p className="mt-1 text-xs text-slate-400">Saat ini: {user.departmentName}</p>}
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={saving}>
                Simpan Perubahan
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
