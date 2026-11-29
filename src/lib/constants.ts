export const ROLES = [
  "STUDENT",
  "LECTURER",
  "ADMIN",
  "FACILITY_ADMIN",
  "ACTIVITY_ADMIN",
  "LEADERSHIP",
  "SUPER_ADMIN",
] as const;

export type RoleCode = (typeof ROLES)[number];

export const ROLE_LABELS: Record<RoleCode, string> = {
  STUDENT: "Mahasiswa",
  LECTURER: "Dosen",
  ADMIN: "Admin",
  FACILITY_ADMIN: "Admin Sarana",
  ACTIVITY_ADMIN: "Admin Kegiatan",
  LEADERSHIP: "Pimpinan",
  SUPER_ADMIN: "Super Admin",
};

export const ADMIN_ROLES: RoleCode[] = [
  "ADMIN",
  "FACILITY_ADMIN",
  "ACTIVITY_ADMIN",
  "SUPER_ADMIN",
];

export const REQUEST_TYPES = ["EVENT_ONLY", "ROOM_ONLY", "EVENT_AND_ROOM"] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  EVENT_ONLY: "Pengajuan Kegiatan Saja",
  ROOM_ONLY: "Peminjaman Ruangan Saja",
  EVENT_AND_ROOM: "Kegiatan & Peminjaman Ruangan",
};

export const REQUEST_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "ADMIN_REVIEW",
  "REVISION_REQUIRED",
  "VERIFIED",
  "WAITING_BUDGET",
  "WAITING_ROOM",
  "APPROVED",
  "READY",
  "IN_PROGRESS",
  "COMPLETED",
  "REPORT_PENDING",
  "CLOSED",
  "REJECTED",
  "CANCELLED",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Diajukan",
  ADMIN_REVIEW: "Ditinjau Admin",
  REVISION_REQUIRED: "Perlu Revisi",
  VERIFIED: "Terverifikasi",
  WAITING_BUDGET: "Menunggu Anggaran",
  WAITING_ROOM: "Menunggu Ruangan",
  APPROVED: "Disetujui",
  READY: "Siap Dilaksanakan",
  IN_PROGRESS: "Sedang Berlangsung",
  COMPLETED: "Selesai",
  REPORT_PENDING: "Menunggu Laporan",
  CLOSED: "Ditutup",
  REJECTED: "Ditolak",
  CANCELLED: "Dibatalkan",
};

export const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-300",
  SUBMITTED: "bg-blue-100 text-blue-800 border-blue-300",
  ADMIN_REVIEW: "bg-blue-100 text-blue-800 border-blue-300",
  REVISION_REQUIRED: "bg-amber-100 text-amber-800 border-amber-300",
  VERIFIED: "bg-cyan-100 text-cyan-800 border-cyan-300",
  WAITING_BUDGET: "bg-amber-100 text-amber-800 border-amber-300",
  WAITING_ROOM: "bg-amber-100 text-amber-800 border-amber-300",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  READY: "bg-emerald-100 text-emerald-800 border-emerald-300",
  IN_PROGRESS: "bg-blue-100 text-blue-800 border-blue-300",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  REPORT_PENDING: "bg-amber-100 text-amber-800 border-amber-300",
  CLOSED: "bg-slate-200 text-slate-700 border-slate-300",
  REJECTED: "bg-red-100 text-red-800 border-red-300",
  CANCELLED: "bg-red-100 text-red-800 border-red-300",
  PENDING: "bg-amber-100 text-amber-800 border-amber-300",
  IN_PROGRESS_TASK: "bg-blue-100 text-blue-800 border-blue-300",
};

export const ACTIVITY_TYPES = [
  "RAPAT",
  "SEMINAR",
  "WORKSHOP",
  "PELATIHAN",
  "KULIAH_UMUM",
  "KOMPETISI",
  "KEGIATAN_MAHASISWA",
  "PENELITIAN",
  "PENGABDIAN",
  "KEGIATAN_FAKULTAS",
  "LAINNYA",
] as const;

export const ACTIVITY_TYPE_LABELS: Record<string, string> = {
  RAPAT: "Rapat",
  SEMINAR: "Seminar",
  WORKSHOP: "Workshop",
  PELATIHAN: "Pelatihan",
  KULIAH_UMUM: "Kuliah Umum",
  KOMPETISI: "Kompetisi",
  KEGIATAN_MAHASISWA: "Kegiatan Mahasiswa",
  PENELITIAN: "Kegiatan Penelitian",
  PENGABDIAN: "Kegiatan Pengabdian",
  KEGIATAN_FAKULTAS: "Kegiatan Fakultas",
  LAINNYA: "Lainnya",
};

export const DOC_TYPES = [
  "PROPOSAL",
  "TOR",
  "RUNDOWN",
  "SURAT_PENDUKUNG",
  "SURAT_UNDANGAN",
  "SURAT_TUGAS_NARASUMBER",
  "SURAT_TUGAS_PANITIA",
  "SURAT_TUGAS_PESERTA",
  "SPPD",
  "DAFTAR_HADIR",
  "MOM",
  "LAPORAN_KEGIATAN",
  "DOKUMENTASI",
  "LAINNYA",
] as const;

export const DOC_TYPE_LABELS: Record<string, string> = {
  PROPOSAL: "Proposal",
  TOR: "TOR (Term of Reference)",
  RUNDOWN: "Rundown Acara",
  SURAT_PENDUKUNG: "Surat Pendukung",
  SURAT_UNDANGAN: "Surat Undangan",
  SURAT_TUGAS_NARASUMBER: "Surat Tugas Narasumber",
  SURAT_TUGAS_PANITIA: "Surat Tugas Panitia",
  SURAT_TUGAS_PESERTA: "Surat Tugas Peserta",
  SPPD: "SPPD",
  DAFTAR_HADIR: "Daftar Hadir",
  MOM: "MOM (Minutes of Meeting)",
  LAPORAN_KEGIATAN: "Laporan Kegiatan",
  DOKUMENTASI: "Dokumentasi",
  LAINNYA: "Dokumen Lainnya",
};

export const FUND_STATUSES = [
  "UNKNOWN",
  "AVAILABLE",
  "UNAVAILABLE",
  "PENDING_CONFIRMATION",
  "APPROVED",
] as const;

export const FUND_STATUS_LABELS: Record<string, string> = {
  UNKNOWN: "Belum diketahui",
  AVAILABLE: "Tersedia",
  UNAVAILABLE: "Belum tersedia",
  PENDING_CONFIRMATION: "Menunggu konfirmasi",
  APPROVED: "Disetujui",
};

export const REQUIREMENT_KEYS = [
  "KONSUMSI",
  "TRANSPORTASI",
  "NARASUMBER",
  "MODERATOR",
  "FASILITATOR",
  "PERALATAN",
  "ALAT_BAHAN",
  "LABORATORIUM",
  "DOKUMENTASI",
  "PUBLIKASI",
  "LAINNYA",
] as const;

export const REQUIREMENT_LABELS: Record<string, string> = {
  KONSUMSI: "Konsumsi",
  TRANSPORTASI: "Transportasi",
  NARASUMBER: "Narasumber",
  MODERATOR: "Moderator",
  FASILITATOR: "Fasilitator",
  PERALATAN: "Peralatan",
  ALAT_BAHAN: "Alat dan Bahan",
  LABORATORIUM: "Laboratorium",
  DOKUMENTASI: "Dokumentasi",
  PUBLIKASI: "Publikasi",
  LAINNYA: "Lainnya",
};

export const TZ = "Asia/Jakarta";

export const ALLOWED_MIME = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "text/plain",
  "application/zip",
];

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
