import { fitWithin, galleryLimits } from "@/lib/gallery";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";

export const photoAccept = "image/jpeg,image/png,image/webp,image/heic,image/heif";

async function webp(bitmap: ImageBitmap, edge: number, quality: number): Promise<Blob> {
  const size = fitWithin(bitmap.width, bitmap.height, edge);
  const canvas = document.createElement("canvas");
  canvas.width = size.width; canvas.height = size.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, size.width, size.height);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
  if (!blob || blob.type !== "image/webp") throw new Error("Browser ini belum bisa membuat WebP. Gunakan Chrome, Edge, Firefox, atau Safari terbaru.");
  return blob;
}

const looksHeic = (file: File) => /heic|heif/i.test(file.type) || /.(heic|heif)$/i.test(file.name);

/**
 * Opens a photo as a bitmap. A HEIC that this browser cannot read (everything but Safari) is turned into a JPEG first, here on
 * the phone, so what goes up is a normal photo; the converter loads only then. `original` is what to store: the converted JPEG
 * in that case, else the file as it was.
 */
export async function openPhoto(file: File): Promise<{ bitmap: ImageBitmap; original: File }> {
  try { return { bitmap: await createImageBitmap(file, { imageOrientation: "from-image" }), original: file }; }
  catch {
    if (!looksHeic(file)) throw new Error("Berkas ini tidak bisa dibuka sebagai foto.");
  }
  try {
    const { heicTo } = await import("heic-to/next");
    const jpeg = await heicTo({ blob: file, type: "image/jpeg", quality: 0.85 });
    const original = new File([jpeg], `${file.name.replace(/.(heic|heif)$/i, "")}.jpg`, { type: "image/jpeg" });
    return { bitmap: await createImageBitmap(original, { imageOrientation: "from-image" }), original };
  } catch {
    throw new Error("Foto HEIC ini tidak bisa diubah di HP ini. Ubah ke JPEG dulu, lalu unggah lagi.");
  }
}

/** Display and thumbnail versions are made here, so the server never decodes guest photos. */
async function versions(bitmap: ImageBitmap) {
  try {
    return { width: bitmap.width, height: bitmap.height, large: await webp(bitmap, galleryLimits.largeEdge, 0.85), thumb: await webp(bitmap, galleryLimits.thumbEdge, 0.75) };
  } finally { bitmap.close(); }
}

async function put(url: string, body: Blob, type: string) {
  const response = await fetch(url, { method: "PUT", body, headers: { "Content-Type": type } }).catch(() => null);
  if (!response?.ok) throw new Error("Unggahan ke penyimpanan gagal. Periksa jaringan lalu coba lagi.");
}

/** Where one upload talks to: `start` is POSTed the sizes, `complete(id)` after the three files are in place. */
export type UploadApi = { start: string; complete: (id: string) => string };

/**
 * The whole two-step upload of one photo; resolves with what the complete call answered. Throws a readable Error. `extra` goes
 * along with the sizes in the first call (an album's wish with its photo).
 */
export async function uploadPhoto<T>(file: File, api: UploadApi, extra: Record<string, unknown> = {}): Promise<T> {
  try {
    if (file.size > galleryLimits.originalBytes) throw new Error("lebih dari 25 MB");
    const opened = await openPhoto(file);
    const made = await versions(opened.bitmap);
    const original = opened.original;
    if (original.size > galleryLimits.originalBytes) throw new Error("lebih dari 25 MB");
    const type = original.type || "image/jpeg";
    const started = await adminRequest<{ id: string; uploads: { original: string; large: string; thumb: string } }>(api.start, {
      method: "POST",
      body: JSON.stringify({ ...extra, original: { type, size: original.size }, large: { size: made.large.size }, thumb: { size: made.thumb.size }, width: made.width, height: made.height }),
    });
    const { id, uploads } = started.data!;
    await Promise.all([put(uploads.original, original, type), put(uploads.large, made.large, "image/webp"), put(uploads.thumb, made.thumb, "image/webp")]);
    const done = await adminRequest<T>(api.complete(id), { method: "POST", body: "{}" });
    return done.data!;
  } catch (cause) {
    throw cause instanceof Error && !("fieldErrors" in cause) && !(cause.name === "AdminApiError") ? cause : new Error(errorMessage(cause));
  }
}

/** Runs `task` over `items` with at most `limit` in flight. */
export async function inParallel<T>(items: T[], limit: number, task: (item: T, index: number) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const index = next++; await task(items[index], index); }
  }));
}
