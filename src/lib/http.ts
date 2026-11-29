import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { ZodError } from "zod";
import { getSessionUser, hasRole, type SessionUser } from "./auth";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import type { RoleCode } from "./constants";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function err(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

export function handleError(e: unknown): NextResponse {
  if (e instanceof ZodError) {
    const first = e.issues[0];
    return err(first ? `${first.path.join(".")}: ${first.message}` : "Validasi gagal", 422, {
      issues: e.issues,
    });
  }
  const msg = e instanceof Error ? e.message : "Terjadi kesalahan server";
  // Konflik jadwal dari exclusion constraint
  if (msg.includes("room_booking_slots_excl") || msg.includes("excludes")) {
    return err("Jadwal bentrok: ruangan sudah dipesan pada rentang waktu tersebut.", 409);
  }
  if (msg.includes("duplicate key") || msg.includes("unique")) {
    return err("Data sudah ada (duplikat).", 409);
  }
  console.error("[api-error]", e);
  return err(msg, 500);
}

export async function requireUser(): Promise<{ user: SessionUser } | NextResponse> {
  const user = await getSessionUser();
  if (!user) return err("Belum login. Silakan masuk terlebih dahulu.", 401);
  return { user };
}

export async function requireRoles(
  allowed: RoleCode[],
): Promise<{ user: SessionUser } | NextResponse> {
  const user = await getSessionUser();
  if (!user) return err("Belum login. Silakan masuk terlebih dahulu.", 401);
  if (!hasRole(user, allowed)) {
    return err("Anda tidak memiliki hak akses untuk resource ini.", 403);
  }
  return { user };
}

export function parsePagination(searchParams: URLSearchParams) {
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") ?? "10") || 10));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export async function audit(
  user: SessionUser | null,
  action: string,
  entityType?: string,
  entityId?: string | null,
  detail?: Record<string, unknown>,
) {
  try {
    const h = await headers();
    await db.insert(activityLogs).values({
      actorId: user?.id ?? null,
      actorEmail: user?.email ?? null,
      action,
      entityType: entityType ?? null,
      entityId: entityId ? (entityId as never) : null,
      detail: detail ?? null,
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: h.get("user-agent") ?? null,
    });
  } catch (e) {
    console.error("[audit-failed]", e);
  }
}
