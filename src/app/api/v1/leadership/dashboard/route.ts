import { NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { handleError, ok, requireRoles } from "@/lib/http";

export async function GET(_req: NextRequest) {
  try {
    const auth = await requireRoles(["LEADERSHIP", "SUPER_ADMIN"] as never);
    if ("status" in auth) return auth;

    const countsRes = await db.execute(sql`
      SELECT
        count(*)::int AS total_pengajuan,
        count(*) FILTER (WHERE status IN ('SUBMITTED','ADMIN_REVIEW','WAITING_BUDGET','WAITING_ROOM'))::int AS menunggu,
        count(*) FILTER (WHERE status IN ('APPROVED','READY','IN_PROGRESS'))::int AS disetujui,
        count(*) FILTER (WHERE status IN ('COMPLETED','CLOSED'))::int AS selesai,
        count(*) FILTER (WHERE status IN ('REJECTED','CANCELLED'))::int AS bermasalah
      FROM requests
    `);

    const perBulan = await db.execute(sql`
      SELECT to_char(date_trunc('month', created_at AT TIME ZONE 'Asia/Jakarta'), 'Mon YYYY') AS bulan,
             count(*)::int AS total
      FROM requests
      WHERE created_at >= (CURRENT_DATE - interval '12 months')
      GROUP BY 1, date_trunc('month', created_at AT TIME ZONE 'Asia/Jakarta')
      ORDER BY date_trunc('month', created_at AT TIME ZONE 'Asia/Jakarta')
    `);

    const perJenis = await db.execute(sql`
      SELECT a.activity_type AS jenis, count(*)::int AS total
      FROM activities a GROUP BY 1 ORDER BY 2 DESC
    `);

    const penggunaanRuangan = await db.execute(sql`
      SELECT r.name AS ruangan, b.name AS gedung, count(rb.id)::int AS total
      FROM room_bookings rb
      JOIN rooms r ON r.id = rb.room_id
      JOIN buildings b ON b.id = r.building_id
      GROUP BY 1,2 ORDER BY 3 DESC LIMIT 10
    `);

    const anggaran = await db.execute(sql`
      SELECT
        COALESCE(sum(estimated_amount),0)::text AS total_estimasi,
        COALESCE(sum(requested_amount),0)::text AS total_diajukan,
        COALESCE(sum(approved_amount),0)::text AS total_disetujui,
        count(*)::int AS jumlah
      FROM budgets
    `);

    const anggaranPerBulan = await db.execute(sql`
      SELECT to_char(date_trunc('month', r.created_at AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM') AS bulan,
             COALESCE(sum(b.approved_amount),0)::text AS disetujui,
             COALESCE(sum(b.requested_amount),0)::text AS diajukan
      FROM budgets b JOIN requests r ON r.id = b.request_id
      WHERE r.created_at >= (CURRENT_DATE - interval '12 months')
      GROUP BY 1 ORDER BY 1
    `);

    const perProdi = await db.execute(sql`
      SELECT COALESCE(applicant_prodi, '-') AS prodi, count(*)::int AS total
      FROM requests GROUP BY 1 ORDER BY 2 DESC LIMIT 10
    `);

    const penggunaanBulanIniRes = await db.execute(sql`
      SELECT count(*)::int AS total FROM room_bookings
      WHERE date_trunc('month', (booking_date::timestamp AT TIME ZONE 'Asia/Jakarta')) = date_trunc('month', CURRENT_DATE)
    `);

    return ok({
      counts: countsRes.rows[0],
      perBulan: perBulan.rows,
      perJenis: perJenis.rows,
      penggunaanRuangan: penggunaanRuangan.rows,
      anggaran: anggaran.rows[0],
      anggaranPerBulan: anggaranPerBulan.rows,
      perProdi: perProdi.rows,
      penggunaanBulanIni: penggunaanBulanIniRes.rows[0],
    });
  } catch (e) {
    return handleError(e);
  }
}
