import { isApplePhone, saveFile } from "@/components/main-wam/momen/saveFile";
import { DownloadFailure, type PickedFile, type RunDeps, type SaveMode } from "@/lib/main-wam/unduh/run";
import type { DownloadItem } from "@/lib/main-wam/unduh/parts";

/*
 * The browser's side of a download (docs/main-wam/KONTRAK.md, keputusan 46): fetching one photo's bytes, handing a file to the phone, the
 * share sheet, the file picker and the screen wake lock. Each is small and each falls back to the plainer way, so what a browser lacks
 * costs a feature, never the download. The sheet and the tests swap these for fakes through RunDeps.
 */

/** The same photo's bytes through our own address; appended to the direct address (`&salin=1`, the file routes answer it with the bytes). */
const copyUrl = (url: string) => `${url}${url.includes("?") ? "&" : "?"}salin=1`;

const failureOf = (status: number): DownloadFailure => (
  status === 401 ? new DownloadFailure("login", "401")
    : status === 404 || status === 410 ? new DownloadFailure("gone", String(status))
      : status === 429 || status >= 500 ? new DownloadFailure("server", String(status))
        : new DownloadFailure("lain", String(status)));

/** The direct storage address is tried first; the copy through our own address only when the browser may not read it (its CORS rule), after three such photos for good. */
let copySuspects = 0;
let viaServer = false;
/** For the tests: forget what was learned about the storage address. */
export const resetFetchMemory = () => { copySuspects = 0; viaServer = false; };

async function read(url: string, signal: AbortSignal): Promise<Uint8Array> {
  const response = await fetch(url, { credentials: "same-origin", signal });
  if (!response.ok) throw failureOf(response.status);
  return new Uint8Array(await response.arrayBuffer());
}

/** One photo's bytes (the 2560 px or 1600 px copy). Throws DownloadFailure for an answer, a TypeError for a network that did not answer. */
export async function fetchPhotoBytes(item: Pick<DownloadItem, "url">, signal: AbortSignal): Promise<Uint8Array> {
  if (!viaServer) {
    try {
      const bytes = await read(item.url, signal);
      copySuspects = 0;
      return bytes;
    } catch (error) {
      // Only "the request never got an answer" (a TypeError) may be the storage's CORS rule; an answer (401, 404, 5xx) is the answer.
      if (signal.aborted || !(error instanceof TypeError) || (typeof navigator !== "undefined" && navigator.onLine === false)) throw error;
    }
  }
  const bytes = await read(copyUrl(item.url), signal);
  if (!viaServer && ++copySuspects >= 3) viaServer = true;
  return bytes;
}

/** A finished file as a download (a link with the download attribute); the blob is released a while after. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const href = URL.createObjectURL(blob);
  try { saveFile(href, fileName); } finally { window.setTimeout(() => URL.revokeObjectURL(href), 30_000); }
}

/** The share sheet with one file; "dibatalkan" when the person closed it. Throws when sharing a file is not possible or not allowed now. */
export async function shareFile(file: File): Promise<"dibagikan" | "dibatalkan"> {
  if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function" || !navigator.canShare({ files: [file] })) throw new Error("Berbagi berkas tidak tersedia.");
  try { await navigator.share({ files: [file] }); return "dibagikan"; }
  catch (error) { if (error instanceof DOMException && error.name === "AbortError") return "dibatalkan"; throw error; }
}

type SavePicker = (options: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<{ createWritable(): Promise<{ write(chunk: Uint8Array<ArrayBuffer>): Promise<void>; close(): Promise<void>; abort(): Promise<void> }> }>;
const picker = (): SavePicker | null => (typeof window !== "undefined" && typeof (window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker === "function" ? (window as unknown as { showSaveFilePicker: SavePicker }).showSaveFilePicker.bind(window) : null);

/** Desktop Chrome and Edge: the "Save as" dialog, then the ZIP streamed into the file as it is made. Needs the tap's own turn; null when the person closed the dialog. */
export async function pickSave(fileName: string): Promise<PickedFile | null> {
  const open = picker();
  if (!open) throw new Error("Pemilih berkas tidak tersedia.");
  try {
    const handle = await open({ suggestedName: fileName, types: [{ description: "ZIP", accept: { "application/zip": [".zip"] } }] });
    const writable = await handle.createWritable();
    return { write: chunk => writable.write(chunk as Uint8Array<ArrayBuffer>), close: () => writable.close(), abort: () => writable.abort() };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    throw error;
  }
}

/** Keeps the screen awake while a download works (best effort: a browser without it, or a refusal, changes nothing). */
export function createWakeLock(): NonNullable<RunDeps["wake"]> {
  let sentinel: { release(): Promise<void> } | null = null;
  let wanted = false;
  const request = async () => {
    try { sentinel = (await (navigator as unknown as { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen")) ?? null; }
    catch { sentinel = null; }
  };
  const again = () => { if (wanted && document.visibilityState === "visible") void request(); };
  return {
    async acquire() { wanted = true; document.addEventListener("visibilitychange", again); await request(); },
    release() { wanted = false; document.removeEventListener("visibilitychange", again); void sentinel?.release().catch(() => undefined); sentinel = null; },
  };
}

/** Which way a download is saved here: iPhone and iPad need a tap per file; desktop Chrome and Edge can stream one file into a chosen place; the rest download one part after the other. */
export function defaultSaveMode(parts: number, fresh: boolean): SaveMode {
  if (isApplePhone()) return "ketuk";
  return fresh && parts === 1 && picker() ? "pilih" : "auto";
}

/** The real pieces of a download, for the sheet; the previews and the tests give their own. */
export function browserDeps(over: Partial<RunDeps> = {}): RunDeps {
  return { fetchBytes: fetchPhotoBytes, download: downloadBlob, share: shareFile, pick: pickSave, wake: createWakeLock(), ...over };
}
