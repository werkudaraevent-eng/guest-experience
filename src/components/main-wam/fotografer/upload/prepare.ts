import { exifTimeOfInstant, exifTimeToIso, insertExifTime, readExifTime, DEFAULT_OFFSET, type ExifTime } from "@/lib/main-wam/fotografer/exif";
import { MAX_SOURCE_BYTES, VARIANT_RULES } from "@/lib/main-wam/fotografer/limits";
import { fitSide } from "@/lib/main-wam/momen/image";
import { convertHeicToJpeg, isHeicContent } from "@/lib/main-wam/momen/heic";
import { activeLang, t } from "@/lib/main-wam/i18n";
import { drawScaled, jpeg, PhotoProblem, release, type Picture } from "@/components/main-wam/momen/upload/compress";
import type { Prepared } from "./engine";

/*
 * A photographer's photo made ready in the browser (keputusan 43): decoded upright (EXIF orientation applied by the browser,
 * never turned by hand), never cropped, written three times as JPEG: besar 2560 px on the long side (what participants download),
 * sedang 1080 px, kecil 560 px. The capture time is read from the ORIGINAL file (the canvas drops EXIF) and written back into the
 * 2560 px copy (exif.ts), so the time the camera recorded survives; a file without it gets the time of the file. The original
 * itself is not sent and not kept. One photo at a time; canvases emptied afterwards.
 */

/** Why a picked file cannot be used, in plain words, or null when it may be decoded. */
export function pickProblem(file: { name: string; type: string; size: number }): string | null {
  const type = file.type.toLowerCase();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const known = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].includes(type) || (!type && ["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(ext));
  if (!known) return t(activeLang(), "fotografer.problem.type");
  if (file.size === 0) return t(activeLang(), "fotografer.problem.empty");
  if (file.size > MAX_SOURCE_BYTES) return t(activeLang(), "fotografer.problem.size", { mb: Math.round(MAX_SOURCE_BYTES / 1024 / 1024) });
  return null;
}

const PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "heic", "heif"];
/** Is it a file the portal takes at all (used to leave out the other files of a folder: .DS_Store, videos, text)? Another kind of image is taken in and refused with a reason. */
export const isPhotoFile = (file: { name: string; type: string }) => file.type.toLowerCase().startsWith("image/") || PHOTO_EXTENSIONS.includes(file.name.split(".").pop()?.toLowerCase() ?? "");

async function decode(file: File): Promise<Picture> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    let target = file;
    if (await isHeicContent(file)) {
      try {
        target = await convertHeicToJpeg(file, 0.92);
        const bitmap = await createImageBitmap(target, { imageOrientation: "from-image" });
        return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
      } catch {
        if (target === file) throw new PhotoProblem(t(activeLang(), "fotografer.problem.unreadable"));
      }
    }
    const url = URL.createObjectURL(target);
    const image = new Image();
    image.src = url;
    try { await image.decode(); } catch { URL.revokeObjectURL(url); throw new PhotoProblem(t(activeLang(), "fotografer.problem.unreadable")); }
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => URL.revokeObjectURL(url) };
  }
}

/** The capture time to keep: EXIF of the original, else the file's own time (as if the camera had written it, in WIB). */
export async function captureTimeOf(file: File): Promise<{ time: ExifTime; iso: string; fromExif: boolean }> {
  const head = new Uint8Array(await file.slice(0, file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name) ? 512 * 1024 : 8 * 1024 * 1024).arrayBuffer());
  const found = readExifTime(head);
  const iso = found ? exifTimeToIso(found) : null;
  if (found && iso) return { time: found, iso, fromExif: true };
  const time = exifTimeOfInstant(file.lastModified || Date.now(), DEFAULT_OFFSET);
  return { time, iso: exifTimeToIso(time) ?? new Date().toISOString(), fromExif: false };
}

export async function preparePhotographerPhoto(file: File): Promise<Prepared> {
  const problem = pickProblem(file);
  if (problem) throw new PhotoProblem(problem);
  const capture = await captureTimeOf(file);
  const picture = await decode(file);
  const canvases: HTMLCanvasElement[] = [];
  try {
    if (!picture.width || !picture.height) throw new PhotoProblem(t(activeLang(), "fotografer.problem.unreadable"));
    const full = { x: 0, y: 0, width: picture.width, height: picture.height };
    const big = drawScaled(picture.source, full, fitSide(picture.width, picture.height, VARIANT_RULES.besar.side));
    canvases.push(big);
    let besar: Blob | null = null;
    for (const quality of VARIANT_RULES.besar.qualities) {
      besar = await jpeg(big, quality);
      if (besar.size <= VARIANT_RULES.besar.aim) break;
    }
    if (!besar) throw new PhotoProblem(t(activeLang(), "fotografer.problem.unreadable"));
    // The camera's time back into the 2560 px copy.
    const withTime = new Blob([insertExifTime(new Uint8Array(await besar.arrayBuffer()), capture.time) as BlobPart], { type: "image/jpeg" });
    const area = { x: 0, y: 0, width: big.width, height: big.height };
    const mid = drawScaled(big, area, fitSide(area.width, area.height, VARIANT_RULES.sedang.side));
    canvases.push(mid);
    const small = drawScaled(big, area, fitSide(area.width, area.height, VARIANT_RULES.kecil.side));
    canvases.push(small);
    const [sedang, kecil] = await Promise.all([jpeg(mid, VARIANT_RULES.sedang.quality), jpeg(small, VARIANT_RULES.kecil.quality)]);
    return { besar: withTime, sedang, kecil, width: big.width, height: big.height, takenAt: capture.iso };
  } finally {
    picture.close();
    canvases.forEach(release);
  }
}
