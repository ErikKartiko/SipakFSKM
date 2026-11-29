"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  DoorOpen,
  Download,
  FileText,
  Send,
  ShieldCheck,
  Upload,
  Users,
  Wallet,
  XCircle,
  AlertTriangle,
  Pencil,
  Ban,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatDateTime, formatIDR } from "@/lib/utils";
import {
  ACTIVITY_TYPE_LABELS,
  ADMIN_ROLES,
  DOC_TYPE_LABELS,
  FUND_STATUS_LABELS,
  REQUEST_STATUS_LABELS,
  REQUEST_TYPE_LABELS,
  REQUIREMENT_LABELS,
} from "@/lib/constants";

type Detail = {
  req: {
    id: string;
    requestNumber: string;
    type: string;
    status: string;
    title: string | null;
    description: string | null;
    participantCount: number | null;
    applicantName: string;
    applicantNipNim: string | null;
    applicantEmail: string | null;
    applicantPhone: string | null;
    applicantProdi: string | null;
    applicantUnit: string | null;
    picName: string | null;
    picContact: string | null;
    isDraft: boolean;
    createdAt: string;
    submittedAt: string | null;
    createdBy: string;
  };
  activity: {
    activityType: string;
    organizer: string | null;
    purpose: string | null;
    targetAudience: string | null;
    speakerName: string | null;
    speakerStatus: string | null;
    scheduleDate: string | null;
    scheduleEndDate: string | null;
    startTime: string | null;
    endTime: string | null;
    prepDate: string | null;
    scheduleNotes: string | null;
    extraNotes: string | null;
  } | null;
  bookings: Array<{
    booking: { id: string; roomId: string; bookingDate: string; startTime: string; endTime: string; purpose: string | null; facilityNeeds: string | null; participantCount: number | null; status: string };
    roomName: string;
    roomCode: string;
    capacity: number;
    buildingName: string;
  }>;
  budget: {
    fundingSource: string | null;
    fundStatus: string;
    estimatedAmount: string;
    requestedAmount: string;
    approvedAmount: string | null;
    notes: string | null;
  } | null;
  requirements: { items: Array<{ key: string; label: string; quantity: number | null; detail: Record<string, unknown> }> } | null;
  documents: Array<{ id: string; docType: string; title: string; fileName: string; mimeType: string; sizeBytes: number; version: number; isLatest: boolean; createdAt: string }>;
  timeline: Array<{ approval: { id: string; action: string; note: string | null; fromStatus: string | null; toStatus: string | null; createdAt: string }; actorName: string; actorEmail: string }>;
  comments: Array<{ comment: { id: string; comment: string; isInternal: boolean; createdAt: string }; authorName: string; authorEmail: string }>;
};

const EDITABLE = ["DRAFT", "REVISION_REQUIRED"];

export default function PengajuanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState<Detail | null>(null);
  const [me, setMe] = useState<{ id: string; roles: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionOpen, setActionOpen] = useState<null | string>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState("");
  const [uploading, setUploading] = useState(false);
  const [files, setFiles] = useState<FileList | null>(null);
  const [docType, setDocType] = useState("PROPOSAL");

  const load = useCallback(async () => {
    try {
      const [dRes, meRes] = await Promise.all([
        fetch(`/api/v1/requests/${id}`),
        fetch("/api/v1/auth/me"),
      ]);
      const d = await dRes.json();
      if (!dRes.ok) throw new Error(d.error);
      setData(d.data);
      const m = await meRes.json();
      if (m.ok) setMe({ id: m.data.user.id, roles: m.data.user.roles });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data || !me) return <Spinner label="Memuat detail pengajuan..." />;

  const isAdmin = me.roles.some((r) => ADMIN_ROLES.includes(r as never));
  const isOwner = data.req.createdBy === me.id;
  const canEdit = isOwner && EDITABLE.includes(data.req.status);

  const doAction = async (action: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/admin/requests/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Berhasil", message: d.data.message });
      setActionOpen(null);
      setNote("");
      await load();
    } catch (e) {
      toast({ type: "error", title: "Gagal", message: e instanceof Error ? e.message : "Kesalahan" });
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    const reason = window.prompt("Alasan pembatalan:");
    if (!reason) return;
    const res = await fetch(`/api/v1/requests/${id}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    const d = await res.json();
    if (!res.ok) return toast({ type: "error", title: "Gagal membatalkan", message: d.error });
    toast({ type: "success", title: "Dibatalkan", message: d.data.message });
    await load();
  };

  const submitComment = async () => {
    if (!comment.trim()) return;
    const res = await fetch(`/api/v1/requests/${id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comment, isInternal: false }),
    });
    const d = await res.json();
    if (!res.ok) return toast({ type: "error", title: "Gagal", message: d.error });
    setComment("");
    toast({ type: "success", title: "Komentar ditambahkan" });
    await load();
  };

  const uploadDocs = async () => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of Array.from(files)) fd.append("files", f);
      fd.append("docType", docType);
      fd.append("title", files[0].name);
      const res = await fetch(`/api/v1/requests/${id}/documents`, { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Dokumen diunggah", message: d.data.message });
      setFiles(null);
      await load();
    } catch (e) {
      toast({ type: "error", title: "Upload gagal", message: e instanceof Error ? e.message : "Kesalahan" });
    } finally {
      setUploading(false);
    }
  };

  const r = data.req;
  const a = data.activity;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href={isAdmin ? "/admin/pengajuan" : "/pengajuan"}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" /> Kembali
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{r.title ?? r.requestNumber}</h1>
            <p className="text-sm font-mono text-navy-700">{r.requestNumber}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={r.status} />
          <Badge className="bg-slate-100 text-slate-700 border-slate-200">{REQUEST_TYPE_LABELS[r.type as keyof typeof REQUEST_TYPE_LABELS]}</Badge>
          {canEdit && (
            <Link href={`/pengajuan/baru?edit=${r.id}`}>
              <Button size="sm" variant="outline">
                <Pencil className="h-4 w-4" /> Ubah
              </Button>
            </Link>
          )}
          {(isOwner || isAdmin) && ["DRAFT", "SUBMITTED", "ADMIN_REVIEW", "REVISION_REQUIRED", "VERIFIED"].includes(r.status) && (
            <Button size="sm" variant="danger" onClick={cancel}>
              <Ban className="h-4 w-4" /> Batalkan
            </Button>
          )}
        </div>
      </div>

      {/* aksi admin */}
      {isAdmin && (
        <Card className="border-navy-200 bg-navy-50/50">
          <CardBody className="flex flex-wrap items-center gap-2 p-4">
            <ShieldCheck className="h-5 w-5 text-navy-700" />
            <span className="mr-2 text-sm font-semibold text-navy-900">Tindakan Admin:</span>
            {r.status === "SUBMITTED" && (
              <Button size="sm" variant="secondary" onClick={() => setActionOpen("review")}>
                Mulai Tinjau
              </Button>
            )}
            {["SUBMITTED", "ADMIN_REVIEW", "VERIFIED"].includes(r.status) && (
              <>
                <Button size="sm" variant="success" onClick={() => setActionOpen("approve")}>
                  <CheckCircle2 className="h-4 w-4" /> Setujui
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setActionOpen("revision")}>
                  <AlertTriangle className="h-4 w-4" /> Minta Revisi
                </Button>
                <Button size="sm" variant="danger" onClick={() => setActionOpen("reject")}>
                  <XCircle className="h-4 w-4" /> Tolak
                </Button>
              </>
            )}
            {r.status === "ADMIN_REVIEW" && (
              <Button size="sm" variant="primary" onClick={() => setActionOpen("verify")}>
                Verifikasi
              </Button>
            )}
          </CardBody>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title="Informasi Pengajuan" description={`Dibuat ${formatDateTime(r.createdAt)}${r.submittedAt ? ` · dikirim ${formatDateTime(r.submittedAt)}` : ""}`} />
            <CardBody className="space-y-2 text-sm">
              <InfoRow label="Pengusul" value={`${r.applicantName}${r.applicantNipNim ? ` (${r.applicantNipNim})` : ""}`} />
              <InfoRow label="Kontak" value={[r.applicantEmail, r.applicantPhone].filter(Boolean).join(" · ") || "-"} />
              <InfoRow label="Prodi / Unit" value={[r.applicantProdi, r.applicantUnit].filter(Boolean).join(" · ") || "-"} />
              <InfoRow label="PIC" value={[r.picName, r.picContact].filter(Boolean).join(" · ") || "-"} />
              <InfoRow label="Deskripsi" value={r.description || "-"} />
              {a && (
                <>
                  <InfoRow label="Jenis Kegiatan" value={ACTIVITY_TYPE_LABELS[a.activityType] ?? a.activityType} />
                  <InfoRow label="Penyelenggara" value={a.organizer || "-"} />
                  <InfoRow label="Tujuan" value={a.purpose || "-"} />
                  <InfoRow label="Sasaran Peserta" value={a.targetAudience || "-"} />
                  <InfoRow label="Jumlah Peserta" value={a.scheduleDate ? String(r.participantCount ?? "-") : String(r.participantCount ?? "-")} />
                  <InfoRow
                    label="Jadwal"
                    value={
                      a.scheduleDate
                        ? `${formatDate(new Date(`${a.scheduleDate}T00:00:00+07:00`))}${a.scheduleEndDate ? ` s.d. ${formatDate(new Date(`${a.scheduleEndDate}T00:00:00+07:00`))}` : ""} · ${a.startTime ?? ""}–${a.endTime ?? ""} WIB${a.prepDate ? ` · persiapan ${formatDate(new Date(`${a.prepDate}T00:00:00+07:00`))}` : ""}`
                        : "-"
                    }
                  />
                  <InfoRow label="Narasumber" value={[a.speakerName, a.speakerStatus].filter(Boolean).join(" — ") || "-"} />
                  <InfoRow label="Keterangan" value={a.extraNotes || a.scheduleNotes || "-"} />
                </>
              )}
            </CardBody>
          </Card>

          {r.type !== "EVENT_ONLY" && (
            <Card>
              <CardHeader title="Peminjaman Ruangan" description={`${data.bookings.length} ruangan`} />
              <CardBody className="space-y-2">
                {data.bookings.length === 0 && <EmptyState title="Tidak ada ruangan" />}
                {data.bookings.map((b) => (
                  <div key={b.booking.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm">
                    <div className="flex items-center gap-2">
                      <DoorOpen className="h-4 w-4 text-navy-600" />
                      <div>
                        <p className="font-semibold text-slate-800">
                          <Link href={`/ruangan/${b.booking.roomId}`} className="hover:underline">
                            {b.roomName}
                          </Link>{" "}
                          <span className="text-xs font-normal text-slate-400">({b.buildingName})</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(new Date(`${b.booking.bookingDate}T00:00:00+07:00`))} · {b.booking.startTime}–{b.booking.endTime} WIB ·
                          kapasitas {b.capacity}
                          {b.booking.participantCount ? ` · ${b.booking.participantCount} peserta` : ""}
                        </p>
                        {b.booking.purpose && <p className="text-xs text-slate-500">Tujuan: {b.booking.purpose}</p>}
                        {b.booking.facilityNeeds && <p className="text-xs text-slate-500">Fasilitas: {b.booking.facilityNeeds}</p>}
                      </div>
                    </div>
                    <StatusBadge status={b.booking.status} />
                  </div>
                ))}
              </CardBody>
            </Card>
          )}

          {r.type !== "ROOM_ONLY" && (
            <>
              <Card>
                <CardHeader title="Anggaran" />
                <CardBody className="space-y-2 text-sm">
                  {!data.budget ? (
                    <EmptyState title="Belum ada data anggaran" />
                  ) : (
                    <>
                      <InfoRow label="Sumber Pendanaan" value={data.budget.fundingSource || "-"} />
                      <InfoRow label="Status Dana" value={FUND_STATUS_LABELS[data.budget.fundStatus] ?? data.budget.fundStatus} />
                      <InfoRow label="Estimasi" value={formatIDR(data.budget.estimatedAmount)} />
                      <InfoRow label="Diajukan" value={formatIDR(data.budget.requestedAmount)} />
                      <InfoRow label="Disetujui" value={data.budget.approvedAmount ? formatIDR(data.budget.approvedAmount) : "-"} />
                      <InfoRow label="Catatan" value={data.budget.notes || "-"} />
                    </>
                  )}
                </CardBody>
              </Card>

              <Card>
                <CardHeader title="Kebutuhan Kegiatan" />
                <CardBody>
                  {!data.requirements || data.requirements.items.length === 0 ? (
                    <EmptyState title="Tidak ada kebutuhan tercatat" />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {data.requirements.items.map((it, i) => (
                        <Badge key={i} className="bg-navy-50 text-navy-800 border-navy-100">
                          {it.label}
                          {it.quantity != null && it.quantity > 0 ? ` × ${it.quantity}` : ""}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardBody>
              </Card>
            </>
          )}

          <Card>
            <CardHeader title="Dokumen" description="Versi lama tetap tersimpan (versioning)" />
            <CardBody className="space-y-3">
              {(isOwner && EDITABLE.includes(r.status)) || isAdmin ? (
                <div className="flex flex-wrap items-end gap-2 rounded-xl bg-slate-50 p-3">
                  <div>
                    <Label>Jenis</Label>
                    <Select value={docType} onChange={(e) => setDocType(e.target.value)} className="w-44">
                      {["PROPOSAL", "TOR", "RUNDOWN", "SURAT_PENDUKUNG", "SURAT_UNDANGAN", "LAPORAN_KEGIATAN", "MOM", "DOKUMENTASI", "LAINNYA"].map((t) => (
                        <option key={t} value={t}>
                          {DOC_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="min-w-48 flex-1">
                    <Label>Berkas (bisa plusieurs)</Label>
                    <input type="file" multiple onChange={(e) => setFiles(e.target.files)} className="w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-navy-800 file:px-3 file:py-1.5 file:text-white" />
                  </div>
                  <Button size="sm" onClick={uploadDocs} loading={uploading} disabled={!files?.length}>
                    <Upload className="h-4 w-4" /> Unggah
                  </Button>
                </div>
              ) : null}
              {data.documents.length === 0 ? (
                <EmptyState title="Belum ada dokumen" message="Unggah proposal/TOR dan dokumen pendukung lainnya di sini." />
              ) : (
                <div className="space-y-1.5">
                  {data.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-navy-600" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">
                            {doc.title} {doc.isLatest ? <Badge className="ml-1 bg-emerald-50 text-emerald-700 border-emerald-200">v{doc.version} terbaru</Badge> : <Badge className="ml-1 bg-slate-100 text-slate-500 border-slate-200">v{doc.version}</Badge>}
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

          <Card>
            <CardHeader title="Komentar" />
            <CardBody className="space-y-3">
              <div className="flex gap-2">
                <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Tulis komentar..." rows={2} className="flex-1" />
                <Button onClick={submitComment}>
                  <Send className="h-4 w-4" /> Kirim
                </Button>
              </div>
              {data.comments.length === 0 ? (
                <EmptyState title="Belum ada komentar" />
              ) : (
                data.comments.map((c) => (
                  <div key={c.comment.id} className="rounded-xl bg-slate-50 p-3 text-sm">
                    <div className="flex justify-between text-xs text-slate-400">
                      <span className="font-semibold text-slate-700">{c.authorName}</span>
                      <span>{formatDateTime(c.comment.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-slate-700">{c.comment.comment}</p>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        </div>

        {/* timeline */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader title="Riwayat Proses" description="Timeline verifikasi & persetujuan" />
            <CardBody>
              {data.timeline.length === 0 ? (
                <EmptyState title="Belum ada riwayat" />
              ) : (
                <ol className="relative space-y-4 border-l-2 border-navy-100 pl-4">
                  {data.timeline.map((t) => (
                    <li key={t.approval.id} className="relative">
                      <span className="absolute -left-[23px] top-0 flex h-4 w-4 items-center justify-center rounded-full bg-navy-700 ring-4 ring-navy-50" />
                      <p className="text-sm font-semibold text-slate-800">{t.approval.action}</p>
                      <p className="text-xs text-slate-500">
                        {t.actorName} · {formatDateTime(t.approval.createdAt)}
                      </p>
                      {t.approval.fromStatus && t.approval.toStatus && (
                        <p className="mt-0.5 text-xs">
                          <StatusBadge status={t.approval.fromStatus} /> → <StatusBadge status={t.approval.toStatus} />
                        </p>
                      )}
                      {t.approval.note && <p className="mt-1 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">{t.approval.note}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* modal aksi admin */}
      <Modal
        open={actionOpen !== null}
        onClose={() => setActionOpen(null)}
        title={
          actionOpen === "approve"
            ? "Setujui Pengajuan"
            : actionOpen === "reject"
              ? "Tolak Pengajuan"
              : actionOpen === "revision"
                ? "Minta Revisi"
                : actionOpen === "verify"
                  ? "Verifikasi Pengajuan"
                  : "Tinjau Pengajuan"
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setActionOpen(null)}>
              Batal
            </Button>
            <Button
              variant={actionOpen === "reject" ? "danger" : actionOpen === "revision" ? "secondary" : "success"}
              loading={busy}
              onClick={() => actionOpen && void doAction(actionOpen)}
            >
              Konfirmasi
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          <Label>Catatan (wajib untuk revisi/penolakan)</Label>
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan untuk pengusul..." />
        </div>
      </Modal>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-slate-50 pb-1.5 sm:flex-row sm:gap-4">
      <span className="w-40 shrink-0 text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span>
      <span className="text-slate-800">{value}</span>
    </div>
  );
}
