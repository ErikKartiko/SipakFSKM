import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: {
    default: "SIPAK FASILKOM — Sistem Informasi Pengajuan Kegiatan & Peminjaman Sarana",
    template: "%s — SIPAK FASILKOM",
  },
  description:
    "Sistem Informasi Pengajuan Kegiatan dan Peminjaman Sarana Fakultas Ilmu Komputer Universitas Jember. Satu pintu digital untuk pengajuan kegiatan, peminjaman ruangan, anggaran, dan administrasi.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="bg-slate-100 text-slate-900 antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
