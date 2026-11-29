import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Halaman manajemen pengguna, pengaturan sistem, dan audit trail hanya untuk SUPER_ADMIN — dicek di server
export default async function SuperAdminLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.roles.includes("SUPER_ADMIN")) {
    redirect("/admin/dashboard");
  }
  return <>{children}</>;
}
