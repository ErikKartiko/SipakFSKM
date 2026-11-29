"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@/lib/validations";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { Card, CardBody } from "@/components/ui/card";

type FormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Login gagal", message: data.error });
        return;
      }
      toast({ type: "success", title: "Berhasil masuk", message: `Selamat datang, ${data.data.user.fullName}` });
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast({ type: "error", title: "Login gagal", message: "Tidak dapat terhubung ke server" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardBody className="p-6">
        <h1 className="text-xl font-bold text-slate-900">Masuk</h1>
        <p className="mt-1 text-sm text-slate-500">Gunakan email dan password akun FASILKOM Anda.</p>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div>
            <Label required>Email</Label>
            <Input type="email" placeholder="nama@unej.ac.id" autoComplete="email" {...register("email")} />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>
          <div>
            <Label required>Password</Label>
            <Input type="password" placeholder="••••••••" autoComplete="current-password" {...register("password")} />
            {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
          </div>
          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-xs font-medium text-navy-700 hover:underline">
              Lupa password?
            </Link>
          </div>
          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Masuk
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          Belum punya akun?{" "}
          <Link href="/register" className="font-medium text-navy-700 hover:underline">
            Daftar
          </Link>
        </p>
        <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
          <p className="font-semibold text-slate-600">Akun contoh (development):</p>
          <p>superadmin@fasilkom.unej.ac.id / SuperAdmin123!</p>
          <p>admin@fasilkom.unej.ac.id / Admin123!</p>
          <p>dosen@fasilkom.unej.ac.id / Dosen123!</p>
          <p>mahasiswa@student.unej.ac.id / Mahasiswa123!</p>
          <p>pimpinan@fasilkom.unej.ac.id / Pimpinan123!</p>
        </div>
      </CardBody>
    </Card>
  );
}
