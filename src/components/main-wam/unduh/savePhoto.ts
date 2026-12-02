import { isApplePhone, saveFile } from "@/components/main-wam/momen/saveFile";
import { stampCaptureTime } from "@/lib/main-wam/unduh/stamp";
import { downloadBlob, fetchPhotoBytes, shareFile } from "./browser";

/*
 * "Simpan foto" for one photo (keputusan 46): the photo's bytes are fetched, its capture time is written into the file when it has none, and
 * the file is saved under `wam-2026_YYYYMMDD-HHMMSS.jpg`. An iPhone or iPad gets the share sheet (Simpan Gambar puts it in Foto, sorted by the
 * time inside the file); everything else gets a download. When the bytes cannot be read here (the storage's CORS rule, no connection) the
 * plain download link of the file route still saves it, as it always did.
 */

export type SavePhotoInput = { url: string; name: string; takenAt: string | null | undefined };
/** What happened: handed to the browser's download, shared, the person closed the share sheet, or the share sheet needs a fresh tap. */
export type SaveOutcome = "diunduh" | "dibagikan" | "dibatalkan" | "perlu-ketukan";

/** The photo as a file with its time inside, or null when its bytes cannot be had (the caller falls back to the plain link). */
export async function preparePhoto(input: SavePhotoInput, fetchBytes: typeof fetchPhotoBytes = fetchPhotoBytes): Promise<File | null> {
  try {
    const bytes = await fetchBytes({ url: input.url }, new AbortController().signal);
    const stamped = input.takenAt ? stampCaptureTime(bytes, input.takenAt) : bytes;
    return new File([stamped as Uint8Array<ArrayBuffer>], input.name, { type: "image/jpeg", lastModified: input.takenAt && Number.isFinite(Date.parse(input.takenAt)) ? Date.parse(input.takenAt) : Date.now() });
  } catch {
    return null;
  }
}

/**
 * Hands the file to the phone. `tap`: this call is the person's own tap (the second one, after "perlu-ketukan"); a share sheet opened after
 * waiting for the file may be refused by iOS, which then asks for that second tap instead of failing.
 */
export async function deliverPhoto(file: File, tap = false): Promise<SaveOutcome> {
  if (isApplePhone()) {
    try { return await shareFile(file); }
    catch (error) { if (!tap && error instanceof DOMException && error.name === "NotAllowedError") return "perlu-ketukan"; }
  }
  downloadBlob(file, file.name);
  return "diunduh";
}

/** The plain way: the file route's own download link (its Content-Disposition names it by the capture time too). */
export const saveByLink = (url: string, name: string) => saveFile(url, name);
