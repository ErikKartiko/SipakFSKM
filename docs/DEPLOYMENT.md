# Panduan Deployment — SIPAK FASILKOM

## Environment (Vercel / environment apa pun)

| Variable | Wajib | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Ya | URL publik aplikasi, dipakai pada tautan email |
| `DATABASE_URL` | Ya | Koneksi PostgreSQL (Vercel Postgres / Supabase / Neon) |
| `EMAIL_FROM` | Opsional | Alamat pengirim email |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Opsional | Bila kosong, email dicatat `SKIPPED_NO_SMTP` (tidak ada notifikasi palsu) |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Opsional | Akun Super Admin pertama saat DB kosong — **wajib diganti** |

Jangan pernah menyimpan secret di repository.

## Langkah

1. Push repo ke GitHub (branch `main`).
2. Buat project di Vercel → import dari GitHub.
3. Set semua environment variable di atas untuk **Production**, **Preview**, dan **Development**.
4. Build command default (`next build`) — CI GitHub Actions (`.github/workflows/ci.yml`) menjalankan
   `next typegen`, `tsc --noEmit`, dan `next build` pada setiap push/PR.
5. Setelah deploy pertama, jalankan sekali di environment yang aman:
   `npx drizzle-kit push` (sekali saja, dari mesin yang punya akses DB) — atau biarkan bootstrap
   `instrumentation.ts` membuat objek khusus (extension/sequence/exclusion constraint) saat start;
   tabel dibuat oleh `drizzle-kit push`.
6. **Jangan** menjalankan migrasi destruktif otomatis pada preview deployment.

## Database

- Buat instance PostgreSQL (Vercel Postgres, Supabase, atau Neon) dan isi `DATABASE_URL`.
- Pastikan ekstensi `btree_gist` tersedia (bootstrap akan membuatnya otomatis: `CREATE EXTENSION IF NOT EXISTS btree_gist`).
