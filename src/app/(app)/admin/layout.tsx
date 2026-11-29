import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/constants";

export const dynamic = "force-dynamic";

// Semua halaman /admin wajib punya salah satu role admin — dicek di server (bukan hanya disembunyikan di menu)
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.roles.some((r) => (ADMIN_ROLES as string[]).includes(r))) {
    redirect("/dashboard");
  }
  return <>{children}</>;
}
