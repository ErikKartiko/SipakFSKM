"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, GraduationCap, LogOut, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { navForRoles, type NavItem } from "@/lib/nav";
import { ROLE_LABELS, type RoleCode } from "@/lib/constants";
import type { SessionUser } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";

export function AppShell({ user, children, unread = 0 }: { user: SessionUser; children: React.ReactNode; unread?: number }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const items = navForRoles(user.roles as RoleCode[]);
  const sections: Record<string, NavItem[]> = {};
  for (const item of items) (sections[item.section] ??= []).push(item);

  const logout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen lg:pl-72">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col overflow-y-auto border-r border-navy-900/10 bg-white lg:flex">
        <Brand />
        <nav className="flex-1 space-y-5 px-4 py-4">
          {Object.entries(sections).map(([section, navs]) => (
            <div key={section}>
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{section}</p>
              <div className="space-y-1">
                {navs.map((item) => {
                  const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                        active ? "bg-navy-800 text-white" : "text-slate-600 hover:bg-navy-50 hover:text-navy-800",
                      )}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-slate-100 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-800 text-sm font-bold text-white">
              {user.fullName.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
              <div className="flex flex-wrap gap-1">
                {user.roles.map((r) => (
                  <Badge key={r} className="bg-navy-50 text-navy-800 border-navy-100">{ROLE_LABELS[r as RoleCode]}</Badge>
                ))}
              </div>
            </div>
          </div>
          <button
            onClick={logout}
            className="mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" /> Keluar
          </button>
        </div>
      </aside>

      {/* Sidebar mobile */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <Brand />
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-5 px-4 py-4">
              {Object.entries(sections).map(([section, navs]) => (
                <div key={section}>
                  <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{section}</p>
                  <div className="space-y-1">
                    {navs.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium",
                          pathname.startsWith(item.href) ? "bg-navy-800 text-white" : "text-slate-600 hover:bg-navy-50",
                        )}
                      >
                        <item.icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
            <div className="border-t border-slate-100 p-4">
              <button
                onClick={logout}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" /> Keluar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Topbar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8">
        <div className="flex items-center gap-3">
          <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-slate-100 lg:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <p className="text-sm font-semibold text-slate-800">Fakultas Ilmu Komputer — Universitas Jember</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/notifikasi"
            className="relative rounded-xl p-2.5 text-slate-600 hover:bg-slate-100"
            title="Notifikasi"
          >
            <Bell className="h-5 w-5" />
            {unread > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
          <Link href="/profil" className="hidden items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-slate-100 sm:flex">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
              {user.fullName.slice(0, 1).toUpperCase()}
            </div>
            <span className="max-w-40 truncate text-sm font-medium text-slate-700">{user.fullName}</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 lg:px-8">{children}</main>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-3 border-b border-slate-100 px-4 py-4">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-800 text-white">
        <GraduationCap className="h-6 w-6" />
      </div>
      <div>
        <p className="text-sm font-bold leading-tight text-navy-900">SIPAK FASILKOM</p>
        <p className="text-[11px] leading-tight text-slate-500">FASILKOM UNEJ</p>
      </div>
    </Link>
  );
}
