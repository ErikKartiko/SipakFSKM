"use client";

import { useCallback, useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton, Spinner, EmptyState, ErrorState } from "@/components/ui/feedback";
import { Table, Th, Td } from "@/components/ui/table";
import { Search } from "lucide-react";

export type Column<T> = {
  header: string;
  render: (item: T) => React.ReactNode;
  className?: string;
};

type Props<T> = {
  url: string;
  columns: Column<T>[];
  pageSize?: number;
  searchPlaceholder?: string;
  extraParams?: Record<string, string>;
  onData?: (items: T[]) => void;
  refreshKey?: number;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyAction?: React.ReactNode;
  rowKey: (item: T) => string;
};

export function DataTable<T extends Record<string, unknown>>({
  url,
  columns,
  pageSize = 10,
  searchPlaceholder = "Cari...",
  extraParams,
  refreshKey,
  emptyTitle = "Belum ada data",
  emptyMessage,
  emptyAction,
  rowKey,
}: Props<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (q) params.set("q", q);
      if (extraParams) for (const [k, v] of Object.entries(extraParams)) if (v) params.set(k, v);
      const res = await fetch(`${url}?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal memuat data");
      setItems(data.data.items as T[]);
      setTotal(Number(data.data.total ?? 0));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, [url, page, pageSize, q, extraParams, refreshKey]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
            className="pl-9"
          />
        </div>
      </div>
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState title={emptyTitle} message={emptyMessage} action={emptyAction} />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                {columns.map((c) => (
                  <Th key={c.header} className={c.className}>
                    {c.header}
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={rowKey(item)} className="hover:bg-slate-50">
                  {columns.map((c) => (
                    <Td key={c.header} className={c.className}>
                      {c.render(item)}
                    </Td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />
        </>
      )}
      {loading && items.length > 0 && <Spinner label="Memperbarui..." />}
    </div>
  );
}
