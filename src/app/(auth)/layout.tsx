import type { ReactNode } from "react";
import Link from "next/link";
import { GraduationCap } from "lucide-react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 px-4 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex items-center justify-center gap-3 text-white">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div className="text-left">
            <p className="text-sm font-bold leading-tight">SIPAK FASILKOM</p>
            <p className="text-[11px] leading-tight text-navy-200">Fakultas Ilmu Komputer Universitas Jember</p>
          </div>
        </Link>
        {children}
      </div>
    </main>
  );
}
