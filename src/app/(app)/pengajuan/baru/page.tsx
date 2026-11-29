import { getSessionUser } from "@/lib/auth";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { RequestForm } from "@/components/request-form";
import type { RequestInput } from "@/lib/validations";

export const dynamic = "force-dynamic";
export const metadata = { title: "Buat Pengajuan Baru" };

export default async function PengajuanBaruPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { edit } = await searchParams;
  let initial: (Partial<RequestInput> & { id?: string }) | undefined;
  if (edit) {
    const [row] = await db.select().from(requests).where(eq(requests.id, edit)).limit(1);
    if (row && row.createdBy === user.id && ["DRAFT", "REVISION_REQUIRED"].includes(row.status)) {
      initial = { ...(row.payload as Partial<RequestInput> | null), id: row.id };
    }
  }
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{initial ? "Ubah Pengajuan" : "Buat Pengajuan Baru"}</h1>
        <p className="text-sm text-slate-500">
          Formulir multi-langkah: jenis pengajuan → identitas → kegiatan → jadwal → ruangan → anggaran → kebutuhan →
          dokumen → konfirmasi.
        </p>
      </div>
      <RequestForm initial={initial} />
    </div>
  );
}
