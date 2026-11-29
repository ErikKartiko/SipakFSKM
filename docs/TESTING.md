# Laporan Pengujian — SIPAK FASILKOM

Pengujian dilakukan via skrip HTTP (curl) terhadap server production lokal (`next build` + `next start`)
serta pembacaan langsung database. Semua skenario wajib lulus.

| # | Skenario | Hasil |
|---|---|---|
| 1 | Login mahasiswa (`mahasiswa@student.unej.ac.id`) | ✅ 200, cookie sesi dibuat |
| 2 | Login dosen | ✅ 200 |
| 3 | Login admin | ✅ 200 |
| 4 | Login password salah | ✅ 401 "Email atau password salah" |
| 5 | Mahasiswa membuat pengajuan (EVENT_AND_ROOM) | ✅ nomor `SIPAK/<tahun>/00001` dibuat dari sequence |
| 6 | Mahasiswa membuat pengajuan ROOM_ONLY | ✅ |
| 7 | Admin verifikasi (review → verify) | ✅ status berubah, tercatat di `approvals` |
| 8 | Admin minta revisi → status REVISION_REQUIRED + notifikasi ke pemohon | ✅ |
| 9 | Pengguna memperbaiki (PUT saat REVISION_REQUIRED) lalu resubmit | ✅ |
| 10 | Admin menyetujui | ✅ APPROVED + booking ikut APPROVED + notifikasi |
| 11 | Admin menolak pengajuan lain | ✅ REJECTED + slot HELD dilepas (RELEASED) |
| 12 | Pengguna membatalkan pengajuan | ✅ CANCELLED + slot dilepas |
| 13 | Peminjaman ruangan berhasil (slot HELD dibuat) | ✅ baris `room_booking_slots` status HELD |
| 14 | Dua pengguna memesan ruangan sama pada waktu sama (simultan via transaksi) | ✅ salah satu gagal 409; dijaga juga exclusion constraint |
| 15 | Dua ruangan berbeda pada waktu sama oleh dua pengguna | ✅ keduanya berhasil |
| 16 | Kapasitas ruangan tidak mencukupi (peserta > kapasitas) | ✅ 422 dengan pesan kapasitas |
| 17 | Mahasiswa mencoba mengakses dashboard admin (GET /api/v1/admin/requests) | ✅ 403 |
| 18 | Pengguna mengakses pengajuan milik orang lain (GET /api/v1/requests/:id) | ✅ 403 |
| 19 | Upload dokumen (multipart) + unduh via endpoint (cek kepemilikan) | ✅ tersimpan di `uploads/`, version bertambah |
| 20 | Unduh dokumen milik orang lain sebagai non-admin | ✅ 403 |
| 21 | Ekspor laporan Excel & PDF | ✅ `Content-Type` xlsx / pdf, file terunduh |
| 22 | Tenggat hari kerja: pengajuan rapat < 3 hari kerja | ✅ 422 dengan alasan hari kerja |
| 23 | Registrasi di luar whitelist domain | ✅ 403 |
| 24 | Health check `/api/health` | ✅ `{ok:true}` |

Catatan: skenario 14 diverifikasi dengan dua koneksi transaksi simultan; hasil bergantung isolasi +
exclusion constraint — tidak ada dua slot HELD yang tumpang tindih untuk `room_id` yang sama.
