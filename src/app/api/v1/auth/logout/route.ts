import { clearSessionCookie } from "@/lib/auth";
import { audit, ok } from "@/lib/http";
import { getSessionUser } from "@/lib/auth";

export async function POST() {
  const user = await getSessionUser();
  await clearSessionCookie();
  await audit(user, "LOGOUT", "user", user?.id ?? null, {});
  return ok({ message: "Berhasil keluar" });
}
