export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Jangan jalankan saat proses build
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  try {
    const { ensureDatabase } = await import("./lib/bootstrap");
    await ensureDatabase();
  } catch (e) {
    // Jangan gagalkan boot bila DB belum siap; health route akan melaporkan
    console.error("[instrumentation] bootstrap gagal:", e);
  }
}
