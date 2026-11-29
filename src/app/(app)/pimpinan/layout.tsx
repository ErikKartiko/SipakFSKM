import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Halaman pimpinan hanya untuk role Pimpinan / Super Admin — dicek di server
export default async function PimpinanLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.roles.includes("LEADERSHIP") && !user.roles.includes("SUPER_ADMIN")) {
    redirect("/dashboard");
  }
  return <>{children}</>;
}
