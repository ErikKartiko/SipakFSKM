import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { ALLOWED_MIME, MAX_FILE_SIZE } from "./constants";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "documents");

// Ekstensi yang diizinkan per MIME type (validasi ganda terhadap konten yang diunggah)
const EXT_BY_MIME: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "application/msword": [".doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "application/vnd.ms-excel": [".xls"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "application/vnd.ms-powerpoint": [".ppt"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/jpg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
  "text/plain": [".txt"],
  "application/zip": [".zip"],
};

export type StoredFile = {
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

export async function storeUpload(opts: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  requestId: string;
}): Promise<StoredFile> {
  if (!ALLOWED_MIME.includes(opts.mimeType)) {
    throw new Error(`Jenis file tidak diizinkan: ${opts.mimeType || "tidak diketahui"}`);
  }
  if (opts.buffer.length === 0) throw new Error("File kosong");
  if (opts.buffer.length > MAX_FILE_SIZE) {
    throw new Error(`Ukuran file melebihi ${MAX_FILE_SIZE / 1024 / 1024} MB`);
  }
  const allowedExt = EXT_BY_MIME[opts.mimeType] ?? [];
  const ext = path.extname(opts.originalName).toLowerCase();
  if (allowedExt.length && !allowedExt.includes(ext)) {
    throw new Error(`Ekstensi file tidak sesuai jenis file (${ext || "tanpa ekstensi"})`);
  }
  const safeExt = ext || allowedExt[0] || ".bin";
  const dir = path.join(UPLOAD_DIR, opts.requestId);
  await mkdir(dir, { recursive: true });
  const fileName = `${Date.now()}-${randomBytes(8).toString("hex")}${safeExt}`;
  const storagePath = path.join(dir, fileName);
  await writeFile(storagePath, opts.buffer);
  return {
    storagePath: path.relative(process.cwd(), storagePath),
    fileName: opts.originalName,
    mimeType: opts.mimeType,
    sizeBytes: opts.buffer.length,
  };
}
