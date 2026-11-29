import { NextRequest } from "next/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { internalTasks, requests, users } from "@/db/schema";
import { ADMIN_ROLES } from "@/lib/constants";
import { audit, handleError, ok, parsePagination, requireRoles, requireUser, err } from "@/lib/http";
import { taskSchema } from "@/lib/validations";
import { notifyUser } from "@/lib/notify";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("status" in auth) return auth;
    const user = auth.user;
    const sp = req.nextUrl.searchParams;
    const { page, pageSize, offset } = parsePagination(sp);
    const status = sp.get("status");
    const isAdmin = user.roles.some((r) => ADMIN_ROLES.includes(r));
    const conds = [];
    if (!isAdmin) conds.push(eq(internalTasks.picUserId, user.id));
    if (status) conds.push(eq(internalTasks.status, status as never));
    const rows = await db
      .select({
        task: internalTasks,
        requestNumber: requests.requestNumber,
        requestTitle: requests.title,
        picName: users.fullName,
      })
      .from(internalTasks)
      .leftJoin(requests, eq(internalTasks.requestId, requests.id))
      .leftJoin(users, eq(internalTasks.picUserId, users.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(internalTasks.createdAt))
      .limit(pageSize)
      .offset(offset);
    const [c] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(internalTasks)
      .where(conds.length ? and(...conds) : undefined);
    return ok({ items: rows, total: c?.c ?? 0, page, pageSize });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRoles(ADMIN_ROLES as never);
    if ("status" in auth) return auth;
    const body = taskSchema.parse(await req.json());
    const [task] = await db
      .insert(internalTasks)
      .values({
        requestId: body.requestId ?? null,
        title: body.title,
        description: body.description ?? null,
        picUserId: body.picUserId ?? null,
        dueDate: body.dueDate ?? null,
        status: "PENDING",
        createdBy: auth.user.id,
      })
      .returning();
    await audit(auth.user, "TASK_CREATE", "task", task.id, body);
    if (body.picUserId && body.picUserId !== auth.user.id) {
      await notifyUser(body.picUserId, {
        title: "Tugas baru untuk Anda",
        message: `${body.title}${body.dueDate ? ` — tenggat ${body.dueDate}` : ""}`,
        link: "/admin/penugasan",
        type: "INFO",
      });
    }
    return ok({ item: task }, 201);
  } catch (e) {
    return handleError(e);
  }
}
