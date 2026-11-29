"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { forgotSchema } from "@/lib/validations";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { Card, CardBody } from "@/components/ui/card";

type FormValues = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(forgotSchema) });

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) return toast({ type: "error", title: "Gagal", message: data.error });
      setDone(true);
      toast({ type: "info", title: "Permintaan tercatat", message: data.data.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardBody className="p-6">
        <h1 className="text-xl font-bold text-slate-900">Lupa Password</h1>
        <p className="mt-1 text-sm text-slate-500">
          Masukkan email akun Anda. Jika SMTP telah dikonfigurasi, tautan reset password akan dikirim ke email Anda
          (status pengiriman dicatat di log email).
        </p>
        {done ? (
          <div className="mt-5 rounded-xl bg-navy-50 p-4 text-sm text-navy-900">
            Jika email terdaftar, tautan reset password telah dikirim. Periksa kotak masuk Anda.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <div>
              <Label required>Email</Label>
              <Input type="email" placeholder="nama@unej.ac.id" {...register("email")} />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>
            <Button type="submit" className="w-full" size="lg" loading={loading}>
              Kirim Tautan Reset
            </Button>
          </form>
        )}
        <p className="mt-4 text-center text-sm text-slate-500">
          <Link href="/login" className="font-medium text-navy-700 hover:underline">
            Kembali ke halaman masuk
          </Link>
        </p>
      </CardBody>
    </Card>
  );
}
