import { getSessionUser } from "@/lib/auth";
import { err, ok } from "@/lib/http";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return err("Belum login", 401);
  return ok({ user });
}
