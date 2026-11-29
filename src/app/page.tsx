import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import {
  ArrowRight,
  CalendarCheck,
  ClipboardCheck,
  DoorOpen,
  FileText,
  GraduationCap,
  ShieldCheck,
  Wallet,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  const features = [
    { icon: ClipboardCheck, title: "Pengajuan Terpusat", desc: "Kegiatan & peminjaman ruangan dalam satu sistem registrasi dengan nomor otomatis SIPAK/TAHUN/URUT." },
    { icon: DoorOpen, title: "Anti Bentrok Jadwal", desc: "Pemeriksaan konflik jadwal ruangan di level database (exclusion constraint) — booking menunggu tetap menahan slot." },
    { icon: ShieldCheck, title: "Workflow Verifikasi", desc: "Verifikasi admin, revisi, persetujuan, dan penolakan dengan riwayat lengkap (timeline & audit trail)." },
    { icon: Wallet, title: "Integrasi Anggaran", desc: "Estimasi, pengajuan, dan persetujuan anggaran terintegrasi; status dana dikelola admin." },
    { icon: FileText, title: "Dokumen Versioning", desc: "Proposal, TOR, rundown, hingga laporan kegiatan tersimpan aman dengan versi unggahan." },
    { icon: CalendarCheck, title: "Kalender & Laporan", desc: "Kalender ketersediaan ruangan serta laporan Excel/PDF untuk pimpinan." },
  ];

  return (
    <main className="min-h-screen bg-gradient-to-b from-navy-900 via-navy-800 to-navy-900 text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">SIPAK FASILKOM</p>
            <p className="text-[11px] leading-tight text-navy-200">Fakultas Ilmu Komputer Universitas Jember</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href="/login" className="rounded-xl border border-white/20 px-4 py-2 text-sm font-medium hover:bg-white/10">
            Masuk
          </Link>
          <Link href="/register" className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-navy-100">
            Daftar
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-16 pt-14 text-center lg:pt-24">
        <p className="mx-auto w-fit rounded-full border border-white/15 bg-white/5 px-4 py-1 text-xs font-medium text-navy-100">
          Satu Pintu Digital FASILKOM UNEJ
        </p>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold leading-tight lg:text-5xl">
          Sistem Informasi Pengajuan Kegiatan &amp; Peminjaman Sarana
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-navy-100">
          Ajukan kegiatan, pinjam ruangan, kelola anggaran, dokumen, dan administrasi dalam satu sistem —
          dengan anti-bentrok jadwal otomatis dan pelaporan untuk pimpinan.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-navy-900 hover:bg-navy-100"
          >
            Mulai Pengajuan <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/login"
            className="rounded-xl border border-white/20 px-6 py-3 text-sm font-medium hover:bg-white/10"
          >
            Masuk ke Akun
          </Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-6 pb-20 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-700">
              <f.icon className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-base font-semibold">{f.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-navy-100">{f.desc}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-white/10 py-6 text-center text-xs text-navy-200">
        © {new Date().getFullYear()} Fakultas Ilmu Komputer Universitas Jember — SIPAK FASILKOM
      </footer>
    </main>
  );
}
