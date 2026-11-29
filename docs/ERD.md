# ERD — SIPAK FASILKOM

Skema PostgreSQL dikelola via Drizzle ORM (`src/db/schema.ts`) dan di-push dengan `npx drizzle-kit push`.
Objek khusus (extension, sequence, exclusion constraint) dibuat oleh bootstrap idempoten di `src/lib/bootstrap.ts`
(yang dijalankan otomatis saat server start melalui `src/instrumentation.ts`).

## Entitas utama

```
roles 1—* user_roles *—1 users 1—* sessions
departments 1—* users
users 1—* requests
requests 1—1 activities
requests 1—* room_bookings 1—* room_booking_slots *—1 rooms *—1 buildings
rooms 1—* room_rules
rooms 1—* room_blackout_dates (room_id NULL = berlaku untuk semua ruangan)
requests 1—1 budgets
requests 1—1 activity_requirements
requests 1—* documents (versioning via kolom version + is_latest)
requests 1—* committees 1—* committee_members
requests 1—* approvals        (riwayat proses: aktor, aksi, from/to status, catatan, waktu)
requests 1—* request_comments (is_internal untuk catatan admin)
users 1—* notifications
users 1—* internal_tasks (penugasan internal, PIC, tenggat, status)
activity_logs                 (audit trail seluruh aksi: aktor, aksi, entitas, IP, UA, waktu)
holidays                      (hari libur — dipakai menghitung hari kerja)
email_logs                    (status pengiriman email: SENT / FAILED / SKIPPED_NO_SMTP)
system_settings               (key-value: whitelist domain, aturan tenggat, dll)
```

## Aturan integritas penting

- **UUID** sebagai primary key seluruh tabel (`gen_random_uuid()`).
- **Nomor pengajuan** `SIPAK/TAHUN/NNNNN` dihasilkan dari PostgreSQL **sequence per tahun**
  (`sipak_req_seq_<tahun>`) di dalam transaksi → aman terhadap pengajuan simultan.
- **Exclusion constraint** pada `room_booking_slots` (partial, hanya baris `status = 'HELD'`):

  ```sql
  ALTER TABLE room_booking_slots
    ADD CONSTRAINT room_booking_slots_no_overlap_excl
    EXCLUDE USING gist (
      room_id WITH =,
      tstzrange(start_at, end_at) WITH &&
    ) WHERE (status = 'HELD');
  ```

  Booking berstatus PENDING menahan slot (HELD); saat ditolak/dibatalkan, slot dilepas (`RELEASED`)
  sehingga tidak ikut dalam constraint. Ini mencegah dua transaksi simultan memesan ruangan & waktu yang sama
  pada level database (butuh extension `btree_gist`).
- **Foreign key** dengan `onDelete: cascade` untuk data turunan, `set null` untuk aktor.
- **Index** pada semua FK dan kolom pencarian (`request_number`, `status`, `created_by`, tanggal booking, dsb).
- Semua timestamp memakai `timestamptz`; aplikasi menampilkan zona waktu **Asia/Jakarta**.
