"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { DOC_TYPE_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";

type Doc = {
  id: string;
  requestId: string;
  docType: string;
  title: string;
  fileName: string;
  sizeBytes: number;
  version: number;
  isLatest: boolean;
  createdAt: string;
};
type Req = { id: string; requestNumber: string; title: string | null; status: string };

export default function DokumenPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [reqs, setReqs] = useState<Record<string, Req>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/v1/requests?pageSize=100");
        const d = await res.json();
        if (!d.ok) throw new Error(d.error);
        const map: Record<string, Req> = {};
        const all: Doc[] = [];
        for (const r of d.data.items as Req[]) {
          map[r.id] = r;
          const dr = await fetch(`/api/v1/requests/${r.id}/documents`);
          const dd = await dr.json();
          if (dd.ok) all.push(...(dd.data.items as Doc[]));
        }
        setReqs(map);
        setDocs(all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Gagal memuat");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dokumen Saya</h1>
        <p className="text-sm text-slate-500">Semua dokumen pada pengajuan milik Anda, termasuk riwayat versi.</p>
      </div>
      <Card>
        <CardHeader title="Daftar Dokumen" />
        <CardBody>
          {loading ? (
            <Spinner />
          ) : error ? (
            <ErrorState message={error} />
          ) : docs.length === 0 ? (
            <EmptyState title="Belum ada dokumen" message="Dokumen yang Anda unggah pada pengajuan akan tampil di sini." />
          ) : (
            <div className="space-y-1.5">
              {docs.map((doc) => (
                <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2.5 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-navy-600" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-800">
                        <Link href={`/pengajuan/${doc.requestId}`} className="hover:underline">
                          {reqs[doc.requestId]?.requestNumber ?? doc.requestId}
                        </Link>{" "}
                        — {doc.title}
                        {doc.isLatest ? (
                          <Badge className="ml-1 bg-emerald-50 text-emerald-700 border-emerald-200">v{doc.version} terbaru</Badge>
                        ) : (
                          <Badge className="ml-1 bg-slate-100 text-slate-500 border-slate-200">v{doc.version} (arsip)</Badge>
                        )}
                      </p>
                      <p className="text-xs text-slate-400">
                        {DOC_TYPE_LABELS[doc.docType as keyof typeof DOC_TYPE_LABELS] ?? doc.docType} · {(doc.sizeBytes / 1024).toFixed(1)} KB · {formatDateTime(doc.createdAt)}
                      </p>
                    </div>
                  </div>
                  <a href={`/api/v1/documents/${doc.id}/download`}>
                    <Button size="sm" variant="outline">
                      <Download className="h-4 w-4" /> Unduh
                    </Button>
                  </a>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
