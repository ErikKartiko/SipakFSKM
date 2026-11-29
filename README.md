# SIPAK FASILKOM

**Sistem Informasi Pengajuan Kegiatan dan Peminjaman Sarana — Fakultas Ilmu Komputer Universitas Jember**

Satu pintu digital untuk pengajuan kegiatan, peminjaman ruangan, anggaran, administrasi, dan monitoring di FASILKOM UNEJ.

## Teknologi

- **Frontend**: Next.js (App Router) + React + TypeScript + Tailwind CSS, ikon Lucide, grafik Recharts, formulir React Hook Form + Zod.
- **Backend**: Next.js Route Handlers (`/api/v1/*`) + TypeScript + validasi Zod di setiap endpoint.
- **Database**: PostgreSQL via **Drizzle ORM** (`src/db/schema.ts`, push dengan `drizzle-kit push`).
- **Autentikasi**: email + password (hash scrypt), sesi httpOnly cookie tersimpan di tabel `sessions`, RBAC multi-role (`user_roles`), reset password via token, whitelist domain email UNEJ.
- **Penyimpanan dokumen**: direktori `uploads/` (private, hanya diakses lewat endpoint download yang memeriksa kepemilikan/role) dengan validasi tipe & ukuran file + versioning.
- **Laporan**: ekspor Excel (.xlsx, ExcelJS) dan PDF (pdf-lib).
- **Zona waktu**: Asia/Jakarta; format tanggal DD-MM-YYYY; mata uang Rupiah (IDR).

> Catatan adaptasi: spesifikasi awal menyebut Supabase Auth/Storage/Prisma. Pada environment ini digunakan
> PostgreSQL lokal + Drizzle ORM + autentikasi sesi sendiri yang ekuivalen secara fungsional (email/password,
> verifikasi, reset password, RBAC, private storage via signed-by-ownership download). Semua kredensial eksternal
> (SMTP) dikonfigurasi lewat environment variable — lihat `.env.example`.

## Menjalankan (development)

```bash
cp .env.example .env          # isi DATABASE_URL dll.
npx drizzle-kit push           # buat skema (sekali; bootstrap juga berjalan otomatis saat start)
npm run dev
```

Saat server pertama kali start, `src/instrumentation.ts` menjalankan bootstrap idempoten:
`btree_gist`, sequence nomor pengajuan per tahun, **exclusion constraint anti-bentrok** pada `room_booking_slots`,
serta seed: role, akun contoh, prodi, gedung & 14 ruangan awal, hari libur, dan pengaturan sistem.

### Akun contoh (development)
| Email | Password | Role |
|---|---|---|
| superadmin@fasilkom.unej.ac.id | SuperAdmin123! | Super Admin |
| admin@fasilkom.unej.ac.id | Admin123! | Admin + Admin Sarana + Admin Kegiatan |
| dosen@fasilkom.unej.ac.id | Dosen123! | Dosen |
| mahasiswa@student.unej.ac.id | Mahasiswa123! | Mahasiswa |
| pimpinan@fasilkom.unej.ac.id | Pimpinan123! | Pimpinan |

## Struktur proyek

```
src/
├── app/
│   ├── (auth)/            login, register, forgot/reset password
│   ├── (app)/             dashboard, pengajuan, ruangan, kalender, dokumen, notifikasi, profil
│   │   ├── admin/         dashboard, pengajuan, kalender, gedung, ruangan, anggaran, penugasan, laporan, pengguna, pengaturan, audit
│   │   └── pimpinan/      dashboard pimpinan
│   └── api/v1/            REST API (auth, users, requests, rooms, bookings, admin, reports, dst.)
├── components/            ui/ (reusable), layout/, calendar/, request-form.tsx, data-table.tsx, charts.tsx
├── lib/                   auth, http helpers, validations (zod), workflow, notify, storage, bootstrap, utils
├── db/                    schema.ts (Drizzle), index.ts (koneksi)
└── instrumentation.ts     bootstrap DB saat server start
docs/                      ERD, API, deployment, testing, panduan
```

## Fitur utama

- 3 jenis pengajuan: `EVENT_ONLY`, `ROOM_ONLY`, `EVENT_AND_ROOM` — satu sistem & satu database.
- Formulir multi-step 9 langkah; simpan draft / kirim; nomor otomatis `SIPAK/TAHUN/NNNNN` (sequence, aman dari race condition).
- Anti-bentrok ruangan di level database (transaksi + exclusion constraint); slot ditahan saat PENDING dan dilepas saat tolak/batal.
- Validasi kapasitas ruangan, jam operasional, dan tenggat hari kerja (5 hari dengan TOR, 3 hari rapat; Sabtu/Minggu/hari libur dikecualikan; pengecualian darurat oleh admin dengan alasan tercatat).
- Workflow status lengkap (DRAFT → … → CLOSED/REJECTED/CANCELLED) dengan timeline & audit trail (`approvals`, `activity_logs`).
- Anggaran (estimasi/diajukan/disetujui, sumber dana, status) — status persetujuan hanya bisa diubah admin.
- Kebutuhan kegiatan (konsumsi, transportasi, narasumber, lab, dll), dokumen dengan versioning, panitia, penugasan internal.
- Notifikasi in-app + email (status pengiriman dicatat jujur di `email_logs`: SENT/FAILED/SKIPPED_NO_SMTP).
- Laporan & dashboard pimpinan (Recharts) + ekspor Excel/PDF.
- RBAC 7 role: Mahasiswa, Dosen, Admin, Admin Sarana, Admin Kegiatan, Pimpinan, Super Admin — dicek di backend setiap endpoint.

## Deployment (Vercel + PostgreSQL)

Lihat `docs/DEPLOYMENT.md`. Ringkas: set environment variable di Vercel
(`NEXT_PUBLIC_APP_URL`, `DATABASE_URL`, `EMAIL_FROM`, `SMTP_*`, `SEED_ADMIN_*`), hubungkan repo GitHub,
build otomatis via `.github/workflows/ci.yml` + Vercel. Jangan menjalankan migrasi destruktif otomatis
pada preview deployment.

## Dokumentasi lain

- `docs/ERD.md` — ERD & aturan integritas database
- `docs/API.md` — dokumentasi endpoint `/api/v1`
- `docs/DEPLOYMENT.md` — panduan deployment Vercel
- `docs/TESTING.md` — skenario & hasil pengujian
- `docs/PANDUAN.md` — panduan admin & pengguna
