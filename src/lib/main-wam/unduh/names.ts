import { DEFAULT_OFFSET, exifTimeOfInstant, type ExifTime } from "@/lib/main-wam/fotografer/exif";

/*
 * What a saved photo and a saved ZIP are called (docs/main-wam/KONTRAK.md, keputusan 46). A phone's gallery and any file manager sort by
 * the file's name when they have nothing better, so the name carries the capture time in WIB (the clock of the event), most
 * significant digit first: `wam-2026_20270106-100215.jpg`. Inside a ZIP the photos of one download also carry a running number, so two
 * photos taken in the same second keep their order and extracting gives ONE flat folder that sorts by time:
 * `wam-2026_20270106-100215_007.jpg`. Pure, no DOM: the server (the name a file route answers with), the browser and the tests share it.
 */

export const FILE_PREFIX = "wam-2026";
/** The ZIP's own prefix; capitals, as the event's name is written. */
export const ZIP_PREFIX = "WAM-2026";

const MIN_YEAR = 1990;
const MAX_YEAR = 2099;

/** The capture time as the clock of WIB, or null when it is not a believable time (not a date, or a year the file formats cannot hold). */
export function captureStamp(takenAt: string | number | Date | null | undefined): { date: string; time: string; exif: ExifTime; at: number } | null {
  if (takenAt === null || takenAt === undefined || takenAt === "") return null;
  const at = takenAt instanceof Date ? takenAt.getTime() : typeof takenAt === "number" ? takenAt : Date.parse(takenAt);
  if (!Number.isFinite(at)) return null;
  const year = new Date(at).getUTCFullYear();
  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  const exif = exifTimeOfInstant(at, DEFAULT_OFFSET);
  const [date, time] = exif.text.split(" ");
  return { date: date.replace(/:/g, ""), time: time.replace(/:/g, ""), exif, at };
}

/** The letters a name may hold: plain ASCII, no spaces; everything else becomes a dash. */
export function safeLabel(text: string, max = 40): string {
  const plain = text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/&/g, " ").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const cut = plain.slice(0, max).replace(/-+$/g, "");
  return cut || "Foto";
}

/** How many digits the running number needs for `total` photos (three at least, so 001 … 247). */
export const sequenceWidth = (total: number) => Math.max(3, String(Math.max(0, Math.trunc(total))).length);

export type NameOptions = {
  /** The photo's place in the download (1-based); left out for a single saved photo. */
  seq?: number;
  /** How many photos the download holds (decides the number's width). */
  total?: number;
  /** Used when the time is not usable: a short id for the file. */
  fallback?: string;
  extension?: string;
};

/**
 * The file name of a photo: `wam-2026_YYYYMMDD-HHMMSS[_nnn].jpg` (WIB). A photo with no usable time falls back to
 * `wam-2026_<short id>[_nnn].jpg`, so it is still a name with no spaces and no surprises.
 */
export function photoFileName(takenAt: string | number | Date | null | undefined, options: NameOptions = {}): string {
  const { seq, total = seq ?? 0, fallback, extension = "jpg" } = options;
  const stamp = captureStamp(takenAt);
  const short = (fallback ?? "").replace(/[^0-9a-z]/gi, "").slice(0, 8).toLowerCase();
  const base = stamp ? `${stamp.date}-${stamp.time}` : short || "foto";
  const number = seq !== undefined && seq > 0 ? `_${String(Math.trunc(seq)).padStart(sequenceWidth(total), "0")}` : "";
  return `${FILE_PREFIX}_${base}${number}.${extension}`;
}

/** What a ZIP part is called: `WAM-2026_<Album>_bagian-2-dari-7.zip`, or `WAM-2026_<Album>.zip` when everything fits in one. */
export function zipFileName(label: string, part: number, parts: number): string {
  const name = `${ZIP_PREFIX}_${safeLabel(label)}`;
  return parts > 1 ? `${name}_bagian-${part}-dari-${parts}.zip` : `${name}.zip`;
}

/** A ZIP entry's modification time: the photo's capture time (the file manager shows it); the moment now when there is none. */
export const entryTime = (takenAt: string | number | Date | null | undefined): Date => {
  const stamp = captureStamp(takenAt);
  return stamp ? new Date(stamp.at) : new Date();
};
