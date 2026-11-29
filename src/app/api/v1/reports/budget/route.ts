import { NextRequest } from "next/server";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { budgets, requests } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
const LEADERSHIP = ["LEADERSHIP", "SUPER_ADMIN"];
import { handleError, ok, parsePagination, requireRoles } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRoles([...ADMIN_ROLES, ...LEADERSHIP] as never);
    if ("status" in auth) return auth;
    const sp = req.nextUrl.searchParams;
    const { page, pageSize, offset } = parsePagination(sp);
    const from = sp.get("from");
    const to = sp.get("to");
    const fundStatus = sp.get("fundStatus");

    const conds = [];
    if (from) conds.push(gte(requests.createdAt, new Date(`${from}T00:00:00+07:00`)));
    if (to) conds.push(lte(requests.createdAt, new Date(`${to}T23:59:59+07:00`)));
    if (fundStatus) conds.push(eq(budgets.fundStatus, fundStatus as never));

    const rows = await db
      .select({
        budget: budgets,
        requestNumber: requests.requestNumber,
        title: requests.title,
        status: requests.status,
        applicantName: requests.applicantName,
        createdAt: requests.createdAt,
      })
      .from(budgets)
      .innerJoin(requests, eq(budgets.requestId, requests.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(requests.createdAt))
      .limit(pageSize)
      .offset(offset);

    const [agg] = await db
      .select({
        totalEstimasi: sql<string>`COALESCE(sum(${budgets.estimatedAmount}),0)::text`,
        totalDiajukan: sql<string>`COALESCE(sum(${budgets.requestedAmount}),0)::text`,
        totalDisetujui: sql<string>`COALESCE(sum(${budgets.approvedAmount}),0)::text`,
        jumlah: sql<number>`count(*)::int`,
      })
      .from(budgets)
      .innerJoin(requests, eq(budgets.requestId, requests.id))
      .where(conds.length ? and(...conds) : undefined);

    const perBulan = await db.execute(sql`
      SELECT to_char(date_trunc('month', r.created_at AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM') AS bulan,
             COALESCE(sum(b.requested_amount),0)::text AS diajukan,
             COALESCE(sum(b.approved_amount),0)::text AS disetujui
      FROM budgets b JOIN requests r ON r.id = b.request_id
      GROUP BY 1 ORDER BY 1
    `);

    return ok({ items: rows, aggregate: agg, perBulan: perBulan.rows, page, pageSize });
  } catch (e) {
    return handleError(e);
  }
}
