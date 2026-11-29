"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetSchema } from "@/lib/validations";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { Card, CardBody } from "@/components/ui/card";

type FormValues = z.infer<typeof resetSchema>;

function ResetForm() {
  const router = useRouter();
  const toast = useToast();
  const sp = useSearchParams();
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { token: sp.get("token") ?? "" },
  });

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) return toast({ type: "error", title: "Reset gagal", message: data.error });
      toast({ type: "success", title: "Password diubah", message: data.data.message });
      router.push("/login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardBody className="p-6">
        <h1 className="text-xl font-bold text-slate-900">Reset Password</h1>
        <p className="mt-1 text-sm text-slate-500">Masukkan token dari email dan password baru Anda.</p>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div>
            <Label required>Token</Label>
            <Input placeholder="Token reset dari email" {...register("token")} />
            {errors.token && <p className="mt-1 text-xs text-red-600">{errors.token.message}</p>}
          </div>
          <div>
            <Label required>Password Baru</Label>
            <Input type="password" autoComplete="new-password" {...register("password")} />
            {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
          </div>
          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Simpan Password Baru
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          <Link href="/login" className="font-medium text-navy-700 hover:underline">
            Kembali ke halaman masuk
          </Link>
        </p>
      </CardBody>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
