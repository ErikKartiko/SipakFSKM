"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema } from "@/lib/validations";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { Card, CardBody } from "@/components/ui/card";

type FormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [domains, setDomains] = useState<string[]>([]);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(registerSchema) });

  useEffect(() => {
    fetch("/api/v1/auth/register")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          setDomains(d.data.emailWhitelistDomains ?? []);
          setDepartments(d.data.departments ?? []);
        }
      })
      .catch(() => {});
  }, []);

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Registrasi gagal", message: data.error });
        return;
      }
      toast({ type: "success", title: "Akun dibuat", message: "Silakan masuk dengan email dan password Anda." });
      router.push("/login");
    } catch {
      toast({ type: "error", title: "Registrasi gagal", message: "Tidak dapat terhubung ke server" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardBody className="p-6">
        <h1 className="text-xl font-bold text-slate-900">Daftar Akun</h1>
        <p className="mt-1 text-sm text-slate-500">
          Registrasi mandiri hanya untuk domain email yang diizinkan:{" "}
          <span className="font-medium text-navy-700">{domains.join(", ") || "belum dikonfigurasi"}</span>. Akun baru
          mendapat role <b>Mahasiswa</b>; role lain ditetapkan Super Admin.
        </p>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div>
            <Label required>Nama Lengkap</Label>
            <Input placeholder="Nama sesuai identitas" {...register("fullName")} />
            {errors.fullName && <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>}
          </div>
          <div>
            <Label required>Email</Label>
            <Input type="email" placeholder="nama@student.unej.ac.id" autoComplete="email" {...register("email")} />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>NIP / NIM</Label>
              <Input placeholder="cth: 232551001" {...register("nipNim")} />
            </div>
            <div>
              <Label>No. Telepon</Label>
              <Input placeholder="cth: 08xxxxxxxxxx" {...register("phone")} />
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
          </div>
          <div>
            <Label required>Password</Label>
            <Input type="password" placeholder="Minimal 8 karakter, ada huruf & angka" autoComplete="new-password" {...register("password")} />
            {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
          </div>
          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Daftar
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          Sudah punya akun?{" "}
          <Link href="/login" className="font-medium text-navy-700 hover:underline">
            Masuk
          </Link>
        </p>
      </CardBody>
    </Card>
  );
}
