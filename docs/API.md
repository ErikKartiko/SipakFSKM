# Dokumentasi API — SIPAK FASILKOM

Semua endpoint di bawah prefix `/api/v1`. Autentikasi via cookie sesi httpOnly (`sipak_session`).
Respons standar: `{ ok: true, data: ... }` atau `{ ok: false, error: "..." }`.
Validasi input memakai **Zod**; seluruh endpoint yang mengubah data wajib login dan dicek rolenya di server.

## Autentikasi
| Method | Path | Keterangan |
|---|---|---|
| POST | `/api/v1/auth/register` | Registrasi (dibatasi whitelist domain email) |
| GET | `/api/v1/auth/register` | Info whitelist domain + daftar prodi/unit |
| POST | `/api/v1/auth/login` | Login email + password → cookie sesi |
| POST | `/api/v1/auth/logout` | Logout (hapus sesi) |
| GET | `/api/v1/auth/me` | Profil user yang sedang login |
| POST | `/api/v1/auth/forgot-password` | Minta token reset (dicatat di `email_logs`) |
| POST | `/api/v1/auth/reset-password` | Reset password dengan token |

## Pengguna & master
| Method | Path | Role |
|---|---|---|
| GET/POST | `/api/v1/users` | Admin+ (GET), SUPER_ADMIN (POST) |
| GET/PATCH | `/api/v1/users/:id` | Diri sendiri atau admin |
| PATCH | `/api/v1/users/:id/roles` | SUPER_ADMIN |
| GET/POST | `/api/v1/departments` | Publik login / SUPER_ADMIN |
| GET/POST | `/api/v1/buildings`, GET/PUT/DELETE `/api/v1/buildings/:id` | Publik login / Admin Sarana |
| GET/POST | `/api/v1/rooms`, GET/PUT/DELETE `/api/v1/rooms/:id` | Publik login / Admin Sarana |
| POST | `/api/v1/rooms/:id/rules`, `/api/v1/rooms/:id/blackouts` | Admin Sarana |
| GET | `/api/v1/rooms/availability?roomId&date&start&end` | Login |
| GET | `/api/v1/rooms/calendar?from&to&roomId&buildingId` | Login |

## Pengajuan (requests)
| Method | Path | Keterangan |
|---|---|---|
| GET/POST | `/api/v1/requests` | GET: milik sendiri (admin: semua); POST: buat draft/kirim (validasi Zod + aturan hari kerja + bentrok + kapasitas di server) |
| GET/PUT/DELETE | `/api/v1/requests/:id` | Detail / ubah (DRAFT & REVISION_REQUIRED) / hapus draft |
| POST | `/api/v1/requests/:id/submit` | Kirim draft |
| POST | `/api/v1/requests/:id/cancel` | Batalkan (slot ruangan dilepaskan) |
| GET | `/api/v1/requests/:id/timeline` | Riwayat proses + komentar |
| POST | `/api/v1/requests/:id/comments` | Tambah komentar |
| GET/POST | `/api/v1/requests/:id/documents` | Daftar / unggah multi-file (multipart `files[]`, `docType`, `title`) |
| GET/PUT | `/api/v1/requests/:id/budget` | PUT hanya admin (status persetujuan dana tidak bisa diubah pemohon) |
| POST | `/api/v1/requests/:id/committee` | Admin menetapkan panitia |

## Peminjaman (bookings)
| Method | Path | Keterangan |
|---|---|---|
| GET/POST | `/api/v1/bookings` | POST dalam transaksi: cek kapasitas + overlap + insert slot HELD (dijaga exclusion constraint) |
| GET/PUT | `/api/v1/bookings/:id` | PUT (admin): APPROVED/REJECTED/CANCELLED — REJECTED/CANCELLED melepaskan slot |
| POST | `/api/v1/bookings/:id/cancel` | Batalkan booking sendiri/admin |

## Admin & workflow
| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/v1/admin/requests?queue=menunggu` | Semua pengajuan |
| POST | `/api/v1/admin/requests/:id/{review,verify,revision,approve,reject,waiting-budget,waiting-room,ready,in-progress,complete,report-pending,close}` | Aksi workflow; setiap aksi tercatat di `approvals` + notifikasi + audit |
| GET/POST | `/api/v1/admin/tasks`, PATCH/DELETE `/api/v1/admin/tasks/:id` | Penugasan internal |
| GET | `/api/v1/admin/dashboard` | Statistik admin |

## Notifikasi, dashboard, laporan, pengaturan
| Method | Path | Role |
|---|---|---|
| GET | `/api/v1/notifications`, POST `/api/v1/notifications/:id/read`, POST `/api/v1/notifications/read-all` | Login |
| GET | `/api/v1/dashboard` | Login |
| GET | `/api/v1/leadership/dashboard` | Pimpinan/Super Admin |
| GET | `/api/v1/reports/activities|rooms|budget` | Admin/Pimpinan |
| GET | `/api/v1/reports/export?type=activities|rooms|budget&format=xlsx|pdf` | Admin/Pimpinan |
| GET/PUT | `/api/v1/settings` | Publik login / SUPER_ADMIN |
| GET/POST/DELETE | `/api/v1/holidays` | Publik login / SUPER_ADMIN |
| GET | `/api/v1/audit` | SUPER_ADMIN |
| GET | `/api/v1/documents/:id/download` | Pemilik/admin (cek kepemilikan via request) |
| DELETE | `/api/v1/documents/:id` | Pemilik (dokumen miliknya) / admin |

## Contoh
```bash
# Login
curl -c /tmp/c.txt -X POST localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"mahasiswa@student.unej.ac.id","password":"Mahasiswa123!"}'

# Buat pengajuan + peminjaman ruangan (EVENT_AND_ROOM)
curl -b /tmp/c.txt -X POST localhost:3000/api/v1/requests \
  -H 'Content-Type: application/json' -d '{
    "type":"EVENT_AND_ROOM","applicantName":"Contoh Mahasiswa",
    "title":"Rapat Koordinasi UKM","activityType":"RAPAT",
    "scheduleDate":"2026-12-10","startTime":"09:00","endTime":"11:00",
    "participantCount":15,"bookings":[{"roomId":"<uuid>",
      "bookingDate":"2026-12-10","startTime":"09:00","endTime":"11:00"}]
  }'
```
