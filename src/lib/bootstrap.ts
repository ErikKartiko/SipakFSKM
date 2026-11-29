import { sql } from "drizzle-orm";
import { db } from "@/db";
import { hashPassword } from "./auth";
import { ROLES, ROLE_LABELS } from "./constants";

/**
 * Memastikan objek database khusus (extension, sequence, exclusion constraint)
 * dan data awal ada. Idempoten — aman dijalankan setiap server start.
 */
export async function ensureDatabase() {
  // 1. Extension untuk exclusion constraint (room_id = pada GiST)
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS btree_gist`);

  // 2. Sequence nomor pengajuan per tahun (dibuat untuk tahun berjalan + tahun depan)
  const year = new Date().getFullYear();
  for (const y of [year, year + 1]) {
    await db.execute(sql.raw(`CREATE SEQUENCE IF NOT EXISTS sipak_req_seq_${y} START WITH 1 INCREMENT BY 1`));
  }

  // 3. Exclusion constraint: mencegah dua slot aktif tumpang tindih pada ruangan yang sama.
  //    Partial constraint hanya berlaku untuk slot berstatus HELD.
  await db.execute(sql.raw(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'room_booking_slots_no_overlap_excl'
      ) THEN
        ALTER TABLE room_booking_slots
        ADD CONSTRAINT room_booking_slots_no_overlap_excl
        EXCLUDE USING gist (
          room_id WITH =,
          tstzrange(start_at, end_at) WITH &&
        ) WHERE (status = 'HELD');
      END IF;
    END $$;
  `));

  await seedIfEmpty();
}

async function seedIfEmpty() {
  const existing = await db.execute(sql`SELECT COUNT(*)::int AS c FROM users`);
  const count = Number((existing.rows[0] as { c: number }).c);
  if (count > 0) return;

  // ---- Roles ----
  for (const code of ROLES) {
    await db.execute(
      sql`INSERT INTO roles (code, name, description) VALUES (${code}, ${ROLE_LABELS[code]}, ${"Role " + ROLE_LABELS[code]}) ON CONFLICT (code) DO NOTHING`,
    );
  }

  // ---- Super admin awal (kredensial dari env, default hanya untuk development lokal) ----
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "superadmin@fasilkom.unej.ac.id";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "SuperAdmin123!";
  await db.execute(sql`
    INSERT INTO users (email, password_hash, full_name, nip_nim, is_active, email_verified)
    VALUES (${adminEmail}, ${hashPassword(adminPassword)}, 'Super Administrator FASILKOM', '000000000000000000', true, true)
    ON CONFLICT (email) DO NOTHING
  `);
  await db.execute(sql`
    INSERT INTO user_roles (user_id, role_id)
    SELECT u.id, r.id FROM users u, roles r
    WHERE u.email = ${adminEmail} AND r.code = 'SUPER_ADMIN'
    ON CONFLICT (user_id, role_id) DO NOTHING
  `);

  // ---- Admin contoh ----
  const admin2Email = process.env.SEED_ADMIN2_EMAIL ?? "admin@fasilkom.unej.ac.id";
  const admin2Password = process.env.SEED_ADMIN2_PASSWORD ?? "Admin123!";
  await db.execute(sql`
    INSERT INTO users (email, password_hash, full_name, nip_nim, is_active, email_verified)
    VALUES (${admin2Email}, ${hashPassword(admin2Password)}, 'Admin Tata Usaha FASILKOM', '198001012010011001', true, true)
    ON CONFLICT (email) DO NOTHING
  `);
  await db.execute(sql`
    INSERT INTO user_roles (user_id, role_id)
    SELECT u.id, r.id FROM users u, roles r
    WHERE u.email = ${admin2Email} AND r.code IN ('ADMIN','FACILITY_ADMIN','ACTIVITY_ADMIN')
    ON CONFLICT (user_id, role_id) DO NOTHING
  `);

  // ---- Contoh pengguna (dosen & mahasiswa) ----
  const sampleUsers: Array<[string, string, string, string, string[]]> = [
    ["dosen@fasilkom.unej.ac.id", "Dosen123!", "Dr. Contoh Dosen, M.Kom", "197505102000121001", ["LECTURER"]],
    ["mahasiswa@student.unej.ac.id", "Mahasiswa123!", "Contoh Mahasiswa", "232551001", ["STUDENT"]],
    ["pimpinan@fasilkom.unej.ac.id", "Pimpinan123!", "Prof. Contoh Pimpinan, Ph.D", "196812312000121002", ["LEADERSHIP"]],
  ];
  for (const [email, password, name, nip, roleCodes] of sampleUsers) {
    await db.execute(sql`
      INSERT INTO users (email, password_hash, full_name, nip_nim, is_active, email_verified)
      VALUES (${email}, ${hashPassword(password)}, ${name}, ${nip}, true, true)
      ON CONFLICT (email) DO NOTHING
    `);
    for (const rc of roleCodes) {
      await db.execute(sql`
        INSERT INTO user_roles (user_id, role_id)
        SELECT u.id, r.id FROM users u, roles r
        WHERE u.email = ${email} AND r.code = ${rc}
        ON CONFLICT (user_id, role_id) DO NOTHING
      `);
    }
  }

  // ---- Program studi / unit ----
  const departments: Array<[string, string, string]> = [
    ["IF", "Informatika", "PRODI"],
    ["SI", "Sistem Informasi", "PRODI"],
    ["TI", "Teknik Informatika", "PRODI"],
    ["TRPL", "Teknologi Rekayasa Perangkat Lunak", "PRODI"],
    ["MIF", "Manajemen Informatika", "PRODI"],
    ["FASILKOM", "Fakultas Ilmu Komputer", "UNIT"],
    ["TU", "Tata Usaha FASILKOM", "UNIT"],
  ];
  for (const [code, name, type] of departments) {
    await db.execute(
      sql`INSERT INTO departments (code, name, type) VALUES (${code}, ${name}, ${type}) ON CONFLICT (code) DO NOTHING`,
    );
  }

  // ---- Gedung & ruangan (data awal sementara, dapat dikelola Super Admin) ----
  await db.execute(sql`
    INSERT INTO buildings (code, name, description, floors) VALUES
      ('GEDUNG_LAMA', 'Gedung Lama FASILKOM', 'Gedung lama Fakultas Ilmu Komputer', 2),
      ('GEDUNG_BARU', 'Gedung Baru FASILKOM', 'Gedung baru Fakultas Ilmu Komputer', 3)
    ON CONFLICT (code) DO NOTHING
  `);
  const roomsSeed: Array<[string, string, number, number, string[], boolean, string]> = [
    // [code, name, floor, capacity, facilities, isLab, buildingCode]
    ["INT-L1", "Ruang Internasional Lt. 1", 1, 20, ["AC", "Proyektor", "WiFi"], false, "GEDUNG_LAMA"],
    ["BACA", "Ruang Baca", 1, 15, ["AC", "WiFi", "Rak Buku"], false, "GEDUNG_LAMA"],
    ["DOSEN3", "Ruang Dosen 3", 1, 10, ["AC", "WiFi"], false, "GEDUNG_LAMA"],
    ["KOMDAS", "Ruang Komputasi Dasar", 1, 25, ["AC", "Komputer", "Proyektor", "WiFi"], true, "GEDUNG_LAMA"],
    ["B1", "Ruang Kuliah B1", 1, 50, ["AC", "Proyektor", "WiFi", "Sound System"], false, "GEDUNG_LAMA"],
    ["B2", "Ruang Kuliah B2", 2, 50, ["AC", "Proyektor", "WiFi"], false, "GEDUNG_LAMA"],
    ["PINFO", "Ruang Pengelola Informasi", 2, 10, ["AC", "WiFi", "Printer"], false, "GEDUNG_LAMA"],
    ["PODCAST", "Ruang Podcast", 2, 4, ["Mixer Audio", "Mikrofon", "Kamera", "WiFi"], false, "GEDUNG_LAMA"],
    ["DEKAN", "Ruang Dekan", 1, 10, ["AC", "WiFi", "Meja Rapat"], false, "GEDUNG_BARU"],
    ["DCHUB", "Ruang DC-Hub", 1, 10, ["AC", "WiFi", "Komputer"], false, "GEDUNG_BARU"],
    ["CWS", "Co Working Space", 2, 20, ["AC", "WiFi", "Stop Kontak"], false, "GEDUNG_BARU"],
    ["INT-BARU", "Ruang Internasional Baru", 2, 20, ["AC", "Proyektor", "WiFi", "Smart TV"], false, "GEDUNG_BARU"],
    ["BOOTCAMP", "Ruang Bootcamp", 3, 60, ["AC", "Proyektor", "WiFi", "Komputer", "Sound System"], false, "GEDUNG_BARU"],
    ["AUDITORIUM", "Auditorium", 1, 60, ["AC", "Proyektor", "Sound System", "WiFi", "Panggung"], false, "GEDUNG_BARU"],
  ];
  for (const [code, name, floor, capacity, facilities, isLab, buildingCode] of roomsSeed) {
    await db.execute(sql`
      INSERT INTO rooms (building_id, code, name, floor, capacity, facilities, is_lab, status)
      SELECT b.id, ${code}, ${name}, ${floor}, ${capacity}, ${JSON.stringify(facilities)}::jsonb, ${isLab}, 'ACTIVE'
      FROM buildings b WHERE b.code = ${buildingCode}
      ON CONFLICT (code) DO NOTHING
    `);
  }

  // ---- Hari libur contoh tahun berjalan ----
  const y = new Date().getFullYear();
  const holidaySeed: Array<[string, string]> = [
    [`${y}-01-01`, "Tahun Baru Masehi"],
    [`${y}-05-01`, "Hari Buruh Nasional"],
    [`${y}-08-17`, "Hari Kemerdekaan RI"],
    [`${y}-12-25`, "Hari Natal"],
  ];
  for (const [date, name] of holidaySeed) {
    await db.execute(sql`INSERT INTO holidays (date, name) VALUES (${date}, ${name}) ON CONFLICT (date) DO NOTHING`);
  }

  // ---- Pengaturan sistem default ----
  const settings: Array<[string, unknown, string]> = [
    ["emailWhitelistDomains", ["unej.ac.id"], "Domain email yang diizinkan registrasi mandiri (dikonfigurasi Super Admin)"],
    ["minDaysWithTor", 5, "Minimal hari kerja pengajuan kegiatan dengan TOR sebelum pelaksanaan"],
    ["minDaysMeeting", 3, "Minimal hari kerja pengajuan rapat sebelum pelaksanaan"],
    ["maxFileSizeMb", 10, "Ukuran maksimum file unggahan (MB)"],
    ["appName", "SIPAK FASILKOM", "Nama aplikasi"],
    ["facultyName", "Fakultas Ilmu Komputer Universitas Jember", "Nama fakultas"],
  ];
  for (const [key, value, desc] of settings) {
    await db.execute(
      sql`INSERT INTO system_settings (key, value, description) VALUES (${key}, ${JSON.stringify(value)}::jsonb, ${desc}) ON CONFLICT (key) DO NOTHING`,
    );
  }

  console.log("[bootstrap] Database diinisialisasi & data awal ditanam (seed).");
}
