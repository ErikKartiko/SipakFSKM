"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  DoorOpen,
  Plus,
  Send,
  Trash2,
  Users,
  Wallet,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Card, CardBody } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { Spinner } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";
import { requestSchema, type RequestInput } from "@/lib/validations";
import {
  ACTIVITY_TYPE_LABELS,
  ACTIVITY_TYPES,
  FUND_STATUS_LABELS,
  FUND_STATUSES,
  REQUEST_TYPE_LABELS,
  REQUIREMENT_KEYS,
  REQUIREMENT_LABELS,
  type RequestType,
} from "@/lib/constants";

type Room = {
  room: { id: string; code: string; name: string; capacity: number; floor: number; status: string; facilities: string[]; isLab: boolean; requiresLabApproval: boolean };
  buildingName: string;
};
type Building = { id: string; code: string; name: string };
type BookingItem = NonNullable<RequestInput["bookings"]>[number];
type ReqItem = { key: string; label: string; quantity: number | null; detail: Record<string, unknown> };

const STEPS_BASE = ["Jenis", "Identitas", "Kegiatan", "Jadwal", "Ruangan", "Anggaran", "Kebutuhan", "Dokumen", "Konfirmasi"];

export function RequestForm({ initial }: { initial?: Partial<RequestInput> & { id?: string } }) {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [me, setMe] = useState<{ fullName: string; email: string; nipNim: string | null; phone: string | null; departmentName: string | null } | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [avail, setAvail] = useState<Record<string, { available: boolean; conflicts: Array<{ startAt: string; endAt: string; requestNumber: string | null }>; blackedOut?: boolean }>>({});

  const [v, setV] = useState<RequestInput>({
    type: "EVENT_AND_ROOM",
    applicantName: "",
    applicantNipNim: "",
    applicantEmail: "",
    applicantPhone: "",
    applicantProdi: "",
    applicantUnit: "",
    picName: "",
    picContact: "",
    title: "",
    activityType: "RAPAT",
    organizer: "",
    description: "",
    purpose: "",
    targetAudience: "",
    participantCount: undefined,
    speakerName: "",
    speakerStatus: "UNCERTAIN",
    extraNotes: "",
    scheduleDate: "",
    scheduleEndDate: "",
    startTime: "",
    endTime: "",
    prepDate: "",
    scheduleNotes: "",
    bookings: [],
    fundingSource: "",
    fundStatus: "UNKNOWN",
    estimatedAmount: undefined,
    requestedAmount: undefined,
    budgetNotes: "",
    requirements: [],
    isDraft: true,
    ...initial,
  });

  const set = <K extends keyof RequestInput>(key: K, val: RequestInput[K]) => setV((prev) => ({ ...prev, [key]: val }));

  useEffect(() => {
    fetch("/api/v1/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          const u = d.data.user;
          setMe(u);
          setV((prev) => ({
            ...prev,
            applicantName: prev.applicantName || u.fullName,
            applicantEmail: prev.applicantEmail || u.email,
            applicantNipNim: prev.applicantNipNim || u.nipNim || "",
            applicantPhone: prev.applicantPhone || u.phone || "",
            applicantProdi: prev.applicantProdi || u.departmentName || "",
            picName: prev.picName || u.fullName,
            picContact: prev.picContact || u.phone || "",
          }));
        }
      });
    fetch("/api/v1/buildings").then((r) => r.json()).then((d) => d.ok && setBuildings(d.data.items));
    fetch("/api/v1/rooms?pageSize=100").then((r) => r.json()).then((d) => d.ok && setRooms(d.data.items));
  }, []);

  const showActivity = v.type !== "ROOM_ONLY";
  const showRoom = v.type !== "EVENT_ONLY";

  const stepKeys = useMemo(() => {
    const s = ["Jenis", "Identitas"];
    if (showActivity) s.push("Kegiatan", "Jadwal");
    if (showRoom) s.push("Ruangan");
    if (showActivity) s.push("Anggaran", "Kebutuhan");
    s.push("Dokumen", "Konfirmasi");
    return s;
  }, [showActivity, showRoom]);

  const stepIndex = Math.min(step, stepKeys.length - 1);

  // ---- peminjaman ruangan ----
  const [pick, setPick] = useState<{ buildingId: string; roomId: string; date: string; start: string; end: string; purpose: string; facilityNeeds: string; participantCount: number | undefined }>({
    buildingId: "",
    roomId: "",
    date: "",
    start: "08:00",
    end: "10:00",
    purpose: "",
    facilityNeeds: "",
    participantCount: undefined,
  });
  const filteredRooms = useMemo(() => rooms.filter((r) => !pick.buildingId || buildings.find((b) => b.id === pick.buildingId && r.buildingName === b.name)?.id === pick.buildingId || r.buildingName === buildings.find((b) => b.id === pick.buildingId)?.name), [rooms, pick.buildingId, buildings]);

  const checkAvailability = async (roomId: string, date: string, start: string, end: string) => {
    const params = new URLSearchParams({ roomId, date, start, end });
    const res = await fetch(`/api/v1/rooms/availability?${params}`);
    const d = await res.json();
    if (d.ok && d.data.items[0]) setAvail((prev) => ({ ...prev, [roomId + date + start + end]: d.data.items[0] }));
  };

  const addBooking = () => {
    if (!pick.roomId || !pick.date || !pick.start || !pick.end) {
      return toast({ type: "warning", title: "Lengkapi data ruangan", message: "Pilih ruangan, tanggal, jam mulai dan selesai." });
    }
    if (pick.start >= pick.end) return toast({ type: "warning", title: "Jam tidak valid", message: "Jam selesai harus lebih besar dari jam mulai." });
    const room = rooms.find((r) => r.room.id === pick.roomId)?.room;
    const pc = pick.participantCount ?? v.participantCount ?? 0;
    if (room && pc > room.capacity)
      return toast({ type: "error", title: "Kapasitas tidak mencukupi", message: `${room.name} berkapasitas ${room.capacity} orang, sedangkan peserta ${pc} orang.` });
    const exists = v.bookings.some((b) => b.roomId === pick.roomId && b.bookingDate === pick.date && b.startTime === pick.start);
    if (exists) return toast({ type: "warning", title: "Sudah ditambahkan", message: "Slot ruangan & waktu ini sudah ada dalam daftar." });
    const key = pick.roomId + pick.date + pick.start + pick.end;
    const a = avail[key];
    if (a && !a.available) return toast({ type: "error", title: "Ruangan tidak tersedia", message: "Terdapat bentrok jadwal atau jadwal pemeliharaan pada slot tersebut." });
    set("bookings", [...v.bookings, { roomId: pick.roomId, bookingDate: pick.date, startTime: pick.start, endTime: pick.end, purpose: pick.purpose, facilityNeeds: pick.facilityNeeds, participantCount: pc || undefined }]);
    toast({ type: "success", title: "Ruangan ditambahkan", message: `${room?.name} ${pick.date} ${pick.start}–${pick.end}` });
    setPick({ ...pick, roomId: "", purpose: "", facilityNeeds: "" });
  };

  // ---- kebutuhan ----
  const toggleReq = (key: string) => {
    const exists = v.requirements.find((r) => r.key === key);
    if (exists) set("requirements", v.requirements.filter((r) => r.key !== key));
    else set("requirements", [...v.requirements, { key, label: REQUIREMENT_LABELS[key] ?? key, quantity: null, detail: {} } as ReqItem]);
  };
  const updateReq = (key: string, patch: Partial<ReqItem>) =>
    set("requirements", v.requirements.map((r) => (r.key === key ? { ...r, ...patch } : r)) as RequestInput["requirements"]);

  // ---- validasi per langkah ----
  const validateStep = (): string | null => {
    const k = stepKeys[stepIndex];
    if (k === "Jenis") return null;
    if (k === "Identitas") {
      if (!v.applicantName.trim()) return "Nama pengusul wajib diisi";
      return null;
    }
    if (k === "Kegiatan") {
      if (!v.title?.trim()) return "Nama kegiatan wajib diisi";
      return null;
    }
    if (k === "Jadwal") {
      if (!v.scheduleDate) return "Tanggal kegiatan wajib diisi";
      if (!v.startTime || !v.endTime) return "Jam mulai & selesai wajib diisi";
      if (v.startTime >= v.endTime) return "Jam selesai harus lebih besar dari jam mulai";
      if (v.scheduleEndDate && v.scheduleEndDate < v.scheduleDate) return "Tanggal selesai tidak boleh sebelum tanggal mulai";
      return null;
    }
    if (k === "Ruangan") {
      if (!v.bookings.length) return "Pilih minimal satu ruangan untuk dipinjam";
      return null;
    }
    return null;
  };

  const next = () => {
    const errMsg = validateStep();
    if (errMsg) return toast({ type: "warning", title: "Lengkapi isian", message: errMsg });
    setStep((s) => Math.min(s + 1, stepKeys.length - 1));
  };
  const prev = () => setStep((s) => Math.max(s - 1, 0));

  const submit = async (isDraft: boolean) => {
    const parsed = requestSchema.safeParse({ ...v, isDraft });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      toast({ type: "error", title: "Validasi gagal", message: `${first.path.join(".")}: ${first.message}` });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(initial?.id ? `/api/v1/requests/${initial.id}` : "/api/v1/requests", {
        method: initial?.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Gagal menyimpan");
      toast({
        type: "success",
        title: isDraft ? "Draft tersimpan" : "Pengajuan terkirim",
        message: `${d.data.requestNumber} — ${isDraft ? "dapat dilanjutkan lain waktu" : "menunggu verifikasi admin"}`,
      });
      router.push(`/pengajuan/${d.data.id}`);
      router.refresh();
    } catch (e) {
      toast({ type: "error", title: "Gagal", message: e instanceof Error ? e.message : "Terjadi kesalahan" });
    } finally {
      setSaving(false);
    }
  };

  const k = stepKeys[stepIndex];

  return (
    <div className="space-y-4">
      {/* stepper */}
      <div className="flex flex-wrap gap-1.5">
        {stepKeys.map((s, i) => (
          <button
            key={s}
            onClick={() => setStep(i)}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition",
              i === stepIndex
                ? "border-navy-800 bg-navy-800 text-white"
                : i < stepIndex
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50",
            )}
          >
            {i < stepIndex ? <Check className="h-3.5 w-3.5" /> : <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[10px]">{i + 1}</span>}
            {s}
          </button>
        ))}
      </div>

      <Card>
        <CardBody className="p-5 lg:p-6">
          {/* STEP 1 — JENIS */}
          {k === "Jenis" && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">Langkah 1 — Jenis Pengajuan</h2>
              <p className="text-sm text-slate-500">Pilih salah satu jenis pengajuan berikut:</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {(["EVENT_ONLY", "ROOM_ONLY", "EVENT_AND_ROOM"] as RequestType[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => set("type", t)}
                    className={cn(
                      "rounded-2xl border p-4 text-left transition",
                      v.type === t ? "border-navy-600 bg-navy-50 ring-2 ring-navy-200" : "border-slate-200 hover:bg-slate-50",
                    )}
                  >
                    <p className="text-sm font-bold text-slate-900">{REQUEST_TYPE_LABELS[t]}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {t === "EVENT_ONLY" && "Kegiatan tanpa peminjaman ruangan fakultas."}
                      {t === "ROOM_ONLY" && "Peminjaman ruangan tanpa pengajuan kegiatan terpisah."}
                      {t === "EVENT_AND_ROOM" && "Kegiatan yang sekaligus membutuhkan fasilitas ruangan."}
                    </p>
                    {v.type === t && <CheckCircle2 className="mt-2 h-5 w-5 text-navy-700" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 2 — IDENTITAS */}
          {k === "Identitas" && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Langkah 2 — Identitas Pengusul</h2>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <Info className="h-3.5 w-3.5" /> Data otomatis diisi dari profil, dapat dilengkapi sesuai kebutuhan.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label required>Nama Pengusul</Label>
                  <Input value={v.applicantName} onChange={(e) => set("applicantName", e.target.value)} />
                </div>
                <div>
                  <Label>NIP / NIM</Label>
                  <Input value={v.applicantNipNim ?? ""} onChange={(e) => set("applicantNipNim", e.target.value)} />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input type="email" value={v.applicantEmail ?? ""} onChange={(e) => set("applicantEmail", e.target.value)} />
                </div>
                <div>
                  <Label>Nomor Telepon</Label>
                  <Input value={v.applicantPhone ?? ""} onChange={(e) => set("applicantPhone", e.target.value)} />
                </div>
                <div>
                  <Label>Program Studi</Label>
                  <Input value={v.applicantProdi ?? ""} onChange={(e) => set("applicantProdi", e.target.value)} />
                </div>
                <div>
                  <Label>Unit / Organisasi</Label>
                  <Input value={v.applicantUnit ?? ""} onChange={(e) => set("applicantUnit", e.target.value)} />
                </div>
                <div>
                  <Label>Nama Penanggung Jawab</Label>
                  <Input value={v.picName ?? ""} onChange={(e) => set("picName", e.target.value)} />
                </div>
                <div>
                  <Label>Kontak Penanggung Jawab</Label>
                  <Input value={v.picContact ?? ""} onChange={(e) => set("picContact", e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 — KEGIATAN */}
          {k === "Kegiatan" && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Langkah 3 — Informasi Kegiatan</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label required>Nama Kegiatan</Label>
                  <Input value={v.title ?? ""} onChange={(e) => set("title", e.target.value)} placeholder="cth: Workshop Machine Learning Dasar" />
                </div>
                <div>
                  <Label>Jenis Kegiatan</Label>
                  <Select value={v.activityType} onChange={(e) => set("activityType", e.target.value as never)}>
                    {ACTIVITY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {ACTIVITY_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Penyelenggara</Label>
                  <Input value={v.organizer ?? ""} onChange={(e) => set("organizer", e.target.value)} />
                </div>
                <div>
                  <Label>Jumlah Peserta</Label>
                  <Input type="number" min={0} value={v.participantCount ?? ""} onChange={(e) => set("participantCount", e.target.value === "" ? undefined : Number(e.target.value))} />
                </div>
                <div>
                  <Label>Sasaran Peserta</Label>
                  <Input value={v.targetAudience ?? ""} onChange={(e) => set("targetAudience", e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label>Deskripsi</Label>
                  <Textarea rows={3} value={v.description ?? ""} onChange={(e) => set("description", e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label>Tujuan Kegiatan</Label>
                  <Textarea rows={2} value={v.purpose ?? ""} onChange={(e) => set("purpose", e.target.value)} />
                </div>
                <div>
                  <Label>Nama Narasumber</Label>
                  <Input value={v.speakerName ?? ""} onChange={(e) => set("speakerName", e.target.value)} />
                </div>
                <div>
                  <Label>Status Kepastian Narasumber</Label>
                  <Select value={v.speakerStatus} onChange={(e) => set("speakerStatus", e.target.value as never)}>
                    <option value="CONFIRMED">Pasti</option>
                    <option value="TENTATIVE">Belum pasti</option>
                    <option value="UNCERTAIN">Masih negosiasi</option>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Label>Keterangan Tambahan</Label>
                  <Textarea rows={2} value={v.extraNotes ?? ""} onChange={(e) => set("extraNotes", e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 — JADWAL */}
          {k === "Jadwal" && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Langkah 4 — Jadwal</h2>
              <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                Aturan: pengajuan dengan TOR minimal 5 hari kerja, rapat minimal 3 hari kerja sebelum pelaksanaan
                (tidak termasuk Sabtu, Minggu, dan hari libur). Pengecualian darurat hanya oleh admin dengan alasan tercatat.
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label required>Tanggal Kegiatan</Label>
                  <Input type="date" value={v.scheduleDate ?? ""} onChange={(e) => set("scheduleDate", e.target.value)} />
                </div>
                <div>
                  <Label>Tanggal Selesai (multi-hari)</Label>
                  <Input type="date" value={v.scheduleEndDate ?? ""} onChange={(e) => set("scheduleEndDate", e.target.value)} />
                </div>
                <div>
                  <Label required>Jam Mulai</Label>
                  <Input type="time" value={v.startTime ?? ""} onChange={(e) => set("startTime", e.target.value)} />
                </div>
                <div>
                  <Label required>Jam Selesai</Label>
                  <Input type="time" value={v.endTime ?? ""} onChange={(e) => set("endTime", e.target.value)} />
                </div>
                <div>
                  <Label>Tanggal Persiapan</Label>
                  <Input type="date" value={v.prepDate ?? ""} onChange={(e) => set("prepDate", e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label>Keterangan Jadwal / Waktu Penggunaan Fasilitas</Label>
                  <Textarea rows={2} value={v.scheduleNotes ?? ""} onChange={(e) => set("scheduleNotes", e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* STEP 5 — RUANGAN */}
          {k === "Ruangan" && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Langkah 5 — Peminjaman Ruangan</h2>
              <p className="text-sm text-slate-500">
                Pilih ruangan, lalu periksa ketersediaan. Bentrok jadwal dicegah otomatis oleh sistem (slot ditahan saat
                menunggu verifikasi).
              </p>
              <div className="grid gap-3 rounded-2xl border border-slate-200 p-4 sm:grid-cols-3">
                <div>
                  <Label>Gedung</Label>
                  <Select value={pick.buildingId} onChange={(e) => setPick({ ...pick, buildingId: e.target.value, roomId: "" })}>
                    <option value="">Semua Gedung</option>
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Ruangan</Label>
                  <Select
                    value={pick.roomId}
                    onChange={(e) => {
                      setPick({ ...pick, roomId: e.target.value });
                      if (e.target.value && pick.date && pick.start && pick.end)
                        void checkAvailability(e.target.value, pick.date, pick.start, pick.end);
                    }}
                  >
                    <option value="">— Pilih ruangan —</option>
                    {filteredRooms.map((r) => (
                      <option key={r.room.id} value={r.room.id} disabled={r.room.status !== "ACTIVE"}>
                        {r.room.name} (Lt.{r.room.floor}, {r.room.capacity} org{r.room.status !== "ACTIVE" ? ` — ${r.room.status}` : ""})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Tanggal</Label>
                  <Input
                    type="date"
                    value={pick.date}
                    onChange={(e) => {
                      setPick({ ...pick, date: e.target.value });
                      if (pick.roomId && e.target.value && pick.start && pick.end)
                        void checkAvailability(pick.roomId, e.target.value, pick.start, pick.end);
                    }}
                  />
                </div>
                <div>
                  <Label>Jam Mulai</Label>
                  <Input
                    type="time"
                    value={pick.start}
                    onChange={(e) => {
                      setPick({ ...pick, start: e.target.value });
                      if (pick.roomId && pick.date && e.target.value && pick.end)
                        void checkAvailability(pick.roomId, pick.date, e.target.value, pick.end);
                    }}
                  />
                </div>
                <div>
                  <Label>Jam Selesai</Label>
                  <Input
                    type="time"
                    value={pick.end}
                    onChange={(e) => {
                      setPick({ ...pick, end: e.target.value });
                      if (pick.roomId && pick.date && pick.start && e.target.value)
                        void checkAvailability(pick.roomId, pick.date, pick.start, e.target.value);
                    }}
                  />
                </div>
                <div>
                  <Label>Jumlah Peserta</Label>
                  <Input type="number" min={1} placeholder={String(v.participantCount ?? "")} value={pick.participantCount ?? ""} onChange={(e) => setPick({ ...pick, participantCount: e.target.value === "" ? undefined : Number(e.target.value) })} />
                </div>
                <div className="sm:col-span-3">
                  <Label>Tujuan Penggunaan</Label>
                  <Input value={pick.purpose} onChange={(e) => setPick({ ...pick, purpose: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <Label>Kebutuhan Fasilitas</Label>
                  <Input value={pick.facilityNeeds} onChange={(e) => setPick({ ...pick, facilityNeeds: e.target.value })} placeholder="cth: proyektor, sound system, konsumsi" />
                </div>
                <div className="flex items-end">
                  <Button type="button" onClick={addBooking} className="w-full">
                    <Plus className="h-4 w-4" /> Tambah ke Daftar
                  </Button>
                </div>
              </div>

              {pick.roomId && pick.date && pick.start && pick.end && avail[pick.roomId + pick.date + pick.start + pick.end] && (
                <div
                  className={cn(
                    "rounded-xl border p-3 text-sm",
                    avail[pick.roomId + pick.date + pick.start + pick.end].available
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-800",
                  )}
                >
                  {avail[pick.roomId + pick.date + pick.start + pick.end].available
                    ? "Ruangan tersedia pada slot tersebut."
                    : "Ruangan TIDAK tersedia pada slot tersebut (bentrok jadwal / pemeliharaan)."}
                </div>
              )}

              <div>
                <Label>Daftar Ruangan yang Dipinjam ({v.bookings.length})</Label>
                {v.bookings.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-400">
                    Belum ada ruangan dipilih
                  </p>
                ) : (
                  <div className="space-y-2">
                    {v.bookings.map((b, i) => {
                      const room = rooms.find((r) => r.room.id === b.roomId)?.room;
                      return (
                        <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm">
                          <div className="flex items-center gap-2">
                            <DoorOpen className="h-4 w-4 text-navy-600" />
                            <div>
                              <p className="font-semibold text-slate-800">{room?.name ?? b.roomId}</p>
                              <p className="text-xs text-slate-500">
                                {formatDate(new Date(`${b.bookingDate}T00:00:00+07:00`))} · {b.startTime}–{b.endTime}
                                {b.participantCount ? ` · ${b.participantCount} org` : ""}
                                {room ? ` · kapasitas ${room.capacity}` : ""}
                              </p>
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => set("bookings", v.bookings.filter((_, j) => j !== i))}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 6 — ANGGARAN */}
          {k === "Anggaran" && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Langkah 6 — Anggaran</h2>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <Info className="h-3.5 w-3.5" /> Status persetujuan anggaran hanya dapat diubah oleh admin — Anda tidak dapat
                mengubahnya secara sepihak.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Sumber Pendanaan</Label>
                  <Input value={v.fundingSource ?? ""} onChange={(e) => set("fundingSource", e.target.value)} placeholder="cth: Dana fakultas, hibah, mandiri" />
                </div>
                <div>
                  <Label>Status Ketersediaan Dana</Label>
                  <Select value={v.fundStatus} onChange={(e) => set("fundStatus", e.target.value as never)}>
                    {FUND_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {FUND_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Estimasi Anggaran (Rp)</Label>
                  <Input type="number" min={0} value={v.estimatedAmount ?? ""} onChange={(e) => set("estimatedAmount", e.target.value === "" ? undefined : Number(e.target.value))} />
                </div>
                <div>
                  <Label>Anggaran yang Diajukan (Rp)</Label>
                  <Input type="number" min={0} value={v.requestedAmount ?? ""} onChange={(e) => set("requestedAmount", e.target.value === "" ? undefined : Number(e.target.value))} />
                </div>
                <div className="sm:col-span-2">
                  <Label>Keterangan Anggaran</Label>
                  <Textarea rows={2} value={v.budgetNotes ?? ""} onChange={(e) => set("budgetNotes", e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* STEP 7 — KEBUTUHAN */}
          {k === "Kebutuhan" && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Langkah 7 — Kebutuhan Kegiatan</h2>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {REQUIREMENT_KEYS.map((key) => {
                  const active = v.requirements.some((r) => r.key === key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleReq(key)}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border p-3 text-left text-sm font-medium transition",
                        active ? "border-navy-600 bg-navy-50 text-navy-900" : "border-slate-200 hover:bg-slate-50",
                      )}
                    >
                      <span className={cn("flex h-4 w-4 items-center justify-center rounded border", active ? "border-navy-700 bg-navy-700 text-white" : "border-slate-300")}>
                        {active && <Check className="h-3 w-3" />}
                      </span>
                      {REQUIREMENT_LABELS[key]}
                    </button>
                  );
                })}
              </div>
              {v.requirements.map((r) => (
                <div key={r.key} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge className="bg-navy-50 text-navy-800 border-navy-100">{r.label}</Badge>
                    <div className="flex items-center gap-1.5">
                      <Label className="mb-0">Kuantitas</Label>
                      <Input
                        type="number"
                        min={0}
                        className="h-8 w-24"
                        value={r.quantity ?? ""}
                        onChange={(e) => updateReq(r.key, { quantity: e.target.value === "" ? null : Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  {r.key === "KONSUMSI" && (
                    <div className="mt-2 grid gap-2 sm:grid-cols-3">
                      <Input placeholder="Jumlah peserta" type="number" value={String(r.detail.jumlahPeserta ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, jumlahPeserta: Number(e.target.value) || "" } })} />
                      <Input placeholder="Jenis konsumsi (snack/meal)" value={String(r.detail.jenis ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, jenis: e.target.value } })} />
                      <Input placeholder="Waktu konsumsi" value={String(r.detail.waktu ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, waktu: e.target.value } })} />
                    </div>
                  )}
                  {r.key === "TRANSPORTASI" && (
                    <div className="mt-2 grid gap-2 sm:grid-cols-3">
                      <Input placeholder="Jumlah orang" type="number" value={String(r.detail.jumlahOrang ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, jumlahOrang: Number(e.target.value) || "" } })} />
                      <Input placeholder="Tujuan" value={String(r.detail.tujuan ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, tujuan: e.target.value } })} />
                      <Input placeholder="Jenis transportasi" value={String(r.detail.jenis ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, jenis: e.target.value } })} />
                    </div>
                  )}
                  {r.key === "NARASUMBER" && (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <Input placeholder="Nama narasumber" value={String(r.detail.nama ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, nama: e.target.value } })} />
                      <Input placeholder="Instansi" value={String(r.detail.instansi ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, instansi: e.target.value } })} />
                      <Select value={String(r.detail.status ?? "UNCERTAIN")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, status: e.target.value } })}>
                        <option value="CONFIRMED">Pasti</option>
                        <option value="TENTATIVE">Belum pasti</option>
                        <option value="UNCERTAIN">Negosiasi</option>
                      </Select>
                      <Input placeholder="Kebutuhan surat tugas (ya/tidak)" value={String(r.detail.suratTugas ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, suratTugas: e.target.value } })} />
                    </div>
                  )}
                  {r.key === "LABORATORIUM" && (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <Input placeholder="Nama laboratorium" value={String(r.detail.namaLab ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, namaLab: e.target.value } })} />
                      <Input placeholder="Peralatan yang dipakai" value={String(r.detail.peralatan ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, peralatan: e.target.value } })} />
                      <Input placeholder="Alat dan bahan" value={String(r.detail.alatBahan ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, alatBahan: e.target.value } })} />
                      <Input placeholder="Izin kepala laboratorium" value={String(r.detail.izin ?? "")} onChange={(e) => updateReq(r.key, { detail: { ...r.detail, izin: e.target.value } })} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* STEP 8 — DOKUMEN */}
          {k === "Dokumen" && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">Langkah 8 — Dokumen Pendukung</h2>
              <p className="text-sm text-slate-500">
                Dokumen (proposal, TOR, rundown, surat pendukung, dll.) dapat diunggah di sini atau setelah pengajuan dibuat
                melalui halaman detail. Maksimal 10 MB per file; format: PDF, DOCX, XLSX, PPTX, gambar, ZIP.
              </p>
              <DocumentUploader
                requestId={initial?.id}
                onUploaded={() => toast({ type: "success", title: "Dokumen diunggah" })}
                allowWithoutRequest={!initial?.id}
              />
              {!initial?.id && (
                <p className="rounded-xl bg-navy-50 p-3 text-xs text-navy-800">
                  Pada pengajuan baru, dokumen akan dilampirkan setelah draft dibuat — klik <b>Simpan Draft</b> lalu unggah
                  dokumen di halaman detail, atau langsung <b>Kirim Pengajuan</b>.
                </p>
              )}
            </div>
          )}

          {/* STEP 9 — KONFIRMASI */}
          {k === "Konfirmasi" && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Langkah 9 — Konfirmasi</h2>
              <Summary v={v} rooms={rooms} />
              <div className="flex flex-col gap-2 rounded-xl bg-navy-50 p-4 text-sm text-navy-900 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  Dengan mengirim, sistem akan membuat nomor registrasi otomatis dengan format{" "}
                  <b>SIPAK/TAHUN/NOMOR URUT</b> (cth: SIPAK/2026/00001).
                </p>
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      {/* navigasi langkah */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" onClick={prev} disabled={stepIndex === 0}>
          <ArrowLeft className="h-4 w-4" /> Sebelumnya
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={() => submit(true)} loading={saving}>
            Simpan Draft
          </Button>
          {stepIndex < stepKeys.length - 1 ? (
            <Button type="button" onClick={next}>
              Selanjutnya <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="button" variant="success" onClick={() => submit(false)} loading={saving}>
              <Send className="h-4 w-4" /> Kirim Pengajuan
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Summary({ v, rooms }: { v: RequestInput; rooms: Room[] }) {
  const rows: Array<[string, string]> = [
    ["Jenis Pengajuan", REQUEST_TYPE_LABELS[v.type]],
    ["Pengusul", `${v.applicantName}${v.applicantNipNim ? ` (${v.applicantNipNim})` : ""}`],
    ["Kontak", [v.applicantEmail, v.applicantPhone].filter(Boolean).join(" · ") || "-"],
    ["Prodi/Unit", [v.applicantProdi, v.applicantUnit].filter(Boolean).join(" · ") || "-"],
    ["PIC", [v.picName, v.picContact].filter(Boolean).join(" · ") || "-"],
  ];
  if (v.type !== "ROOM_ONLY") {
    rows.push(
      ["Nama Kegiatan", v.title ?? "-"],
      ["Jenis Kegiatan", ACTIVITY_TYPE_LABELS[v.activityType ?? "RAPAT"] ?? "-"],
      ["Penyelenggara", v.organizer ?? "-"],
      ["Peserta", v.participantCount != null ? `${v.participantCount} orang` : "-"],
      ["Jadwal", [v.scheduleDate && formatDate(new Date(`${v.scheduleDate}T00:00:00+07:00`)), v.scheduleEndDate && `s.d. ${formatDate(new Date(`${v.scheduleEndDate}T00:00:00+07:00`))}`, v.startTime && v.endTime ? `${v.startTime}–${v.endTime} WIB` : ""].filter(Boolean).join(" · ") || "-"],
      ["Narasumber", [v.speakerName, v.speakerStatus].filter(Boolean).join(" — ") || "-"],
      ["Anggaran Diajukan", v.requestedAmount != null ? `Rp ${Number(v.requestedAmount).toLocaleString("id-ID")}` : "-"],
      ["Sumber Dana", [v.fundingSource, v.fundStatus ? FUND_STATUS_LABELS[v.fundStatus] : ""].filter(Boolean).join(" — ") || "-"],
      ["Kebutuhan", v.requirements.length ? v.requirements.map((r) => r.label).join(", ") : "-"],
    );
  }
  return (
    <div className="space-y-2">
      {rows.map(([a, b]) => (
        <div key={a} className="flex flex-col gap-0.5 border-b border-slate-100 pb-2 text-sm sm:flex-row sm:gap-4">
          <span className="w-44 shrink-0 font-medium text-slate-500">{a}</span>
          <span className="text-slate-900">{b}</span>
        </div>
      ))}
      {v.type !== "EVENT_ONLY" && (
        <div className="pt-1">
          <p className="mb-1 w-44 text-sm font-medium text-slate-500">Ruangan ({v.bookings.length})</p>
          {v.bookings.map((b, i) => {
            const room = rooms.find((r) => r.room.id === b.roomId)?.room;
            return (
              <p key={i} className="text-sm text-slate-900">
                • {room?.name ?? b.roomId} — {formatDate(new Date(`${b.bookingDate}T00:00:00+07:00`))} {b.startTime}–{b.endTime} WIB
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DocumentUploader({ requestId, onUploaded, allowWithoutRequest }: { requestId?: string; onUploaded?: () => void; allowWithoutRequest?: boolean }) {
  const toast = useToast();
  const [files, setFiles] = useState<FileList | null>(null);
  const [docType, setDocType] = useState("PROPOSAL");
  const [title, setTitle] = useState("");
  const [uploading, setUploading] = useState(false);

  if (!requestId && allowWithoutRequest) {
    return <p className="text-sm text-slate-500">Unggah dokumen setelah draft tersimpan.</p>;
  }
  if (!requestId) return null;

  const upload = async () => {
    if (!files?.length) return toast({ type: "warning", title: "Pilih file dahulu" });
    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of Array.from(files)) fd.append("files", f);
      fd.append("docType", docType);
      fd.append("title", title || files[0].name);
      const res = await fetch(`/api/v1/requests/${requestId}/documents`, { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast({ type: "success", title: "Berhasil", message: d.data.message });
      setFiles(null);
      onUploaded?.();
    } catch (e) {
      toast({ type: "error", title: "Upload gagal", message: e instanceof Error ? e.message : "Kesalahan" });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label>Jenis Dokumen</Label>
          <Select value={docType} onChange={(e) => setDocType(e.target.value)}>
            {["PROPOSAL", "TOR", "RUNDOWN", "SURAT_PENDUKUNG", "SURAT_UNDANGAN", "LAPORAN_KEGIATAN", "DOKUMENTASI", "LAINNYA"].map((t) => (
              <option key={t} value={t}>
                {t.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </div>
        <div className="sm:col-span-2">
          <Label>Judul Dokumen</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="cth: Proposal Kegiatan Workshop" />
        </div>
      </div>
      <input
        type="file"
        multiple
        onChange={(e) => setFiles(e.target.files)}
        className="w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-800 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-navy-700"
      />
      <Button type="button" onClick={upload} loading={uploading} disabled={!files?.length}>
        Unggah Dokumen
      </Button>
    </div>
  );
}
