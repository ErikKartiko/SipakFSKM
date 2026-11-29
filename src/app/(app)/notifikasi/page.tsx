"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { Pagination } from "@/components/ui/pagination";
import { cn, formatDateTime } from "@/lib/utils";

type Notif = { id: string; title: string; message: string; link: string | null; type: string; isRead: boolean; createdAt: string };

export default function NotifikasiPage() {
  const [items, setItems] = useState<Notif[]>([]);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pageSize = 15;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/notifications?page=${page}&pageSize=${pageSize}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setItems(d.data.items);
      setTotal(d.data.total);
      setUnread(d.data.unread);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const markRead = async (id: string) => {
    await fetch(`/api/v1/notifications/${id}/read`, { method: "POST" });
    await load();
  };
  const markAll = async () => {
    await fetch("/api/v1/notifications/read-all", { method: "POST" });
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifikasi</h1>
          <p className="text-sm text-slate-500">{unread} belum dibaca</p>
        </div>
        {unread > 0 && (
          <Button variant="outline" size="sm" onClick={markAll}>
            <CheckCheck className="h-4 w-4" /> Tandai semua dibaca
          </Button>
        )}
      </div>
      <Card>
        <CardHeader title="Daftar Notifikasi" />
        <CardBody>
          {loading ? (
            <Spinner />
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : items.length === 0 ? (
            <EmptyState title="Belum ada notifikasi" message="Notifikasi status pengajuan, tugas, dan pengumuman akan muncul di sini." />
          ) : (
            <>
              <div className="space-y-2">
                {items.map((n) => (
                  <div
                    key={n.id}
                    className={cn("rounded-xl border p-3 text-sm", n.isRead ? "border-slate-100 bg-white" : "border-navy-200 bg-navy-50/60")}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2">
                        <Bell className={cn("mt-0.5 h-4 w-4", n.isRead ? "text-slate-300" : "text-navy-600")} />
                        <div>
                          <p className="font-semibold text-slate-800">{n.title}</p>
                          <p className="mt-0.5 text-slate-600">{n.message}</p>
                          <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        {!n.isRead && (
                          <Button size="sm" variant="ghost" onClick={() => void markRead(n.id)}>
                            Tandai dibaca
                          </Button>
                        )}
                        {n.link && (
                          <Link href={n.link}>
                            <Button size="sm" variant="outline">
                              Buka
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />
            </>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
