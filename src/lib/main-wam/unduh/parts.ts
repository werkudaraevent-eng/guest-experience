/*
 * Many photos become ZIP parts (docs/main-wam/KONTRAK.md, keputusan 46): a phone never holds one huge archive, so a download is cut
 * into parts of at most 40 photos AND about 100 MB, taken in capture order. 247 photos → 7 parts ("Bagian 1 dari 7"). Pure.
 */

export const DOWNLOAD_RULES = {
  /** Photos in one part, at most. */
  photosPerPart: 40,
  /** What one part holds, at most (counted from each photo's size hint). */
  bytesPerPart: 100 * 1024 * 1024,
  /** Files fetched at once. */
  concurrency: 3,
  /** Tries per file (the first and two more) before the part says it failed. */
  attempts: 3,
  /** The most photos one download holds (the id list is read up to this). */
  cap: 5000,
} as const;

/** What a photo weighs when nothing says so: the large Momen copy is at most 500 KB; a photographer's 2560 px one about 1–2 MB (its size is known). */
export const SIZE_HINT = { momen: 600 * 1024, fotografer: 2 * 1024 * 1024 } as const;

/** One photo to download: where its 2560 px (or 1600 px) copy is, when it was taken, and about how big it is. */
export type DownloadItem = {
  id: string;
  /** ISO time the photo was taken; it names the file and is written into the file when the file has none. */
  takenAt: string;
  /** The address that answers the file (the file route; it checks access every time). */
  url: string;
  /** The file's size when known (a photographer's photo), else null and the hint is used. */
  bytes: number | null;
  /** The name for the address of a preview (not used by the download itself). */
  kind?: "momen" | "fotografer";
};

export type Part = {
  /** 1-based. */
  index: number;
  items: DownloadItem[];
  /** The running number of this part's first photo in the whole download (1-based): the ZIP names continue across parts. */
  firstSeq: number;
  /** About how many bytes the part holds (hints where sizes are not known). */
  bytes: number;
};

export type Plan = { items: DownloadItem[]; parts: Part[]; bytes: number };

/** The photos in the order they are saved: oldest first, a tie by id; a photo listed twice is kept once. */
export function orderItems(items: readonly DownloadItem[]): DownloadItem[] {
  const seen = new Set<string>();
  const unique = items.filter(item => (seen.has(item.id) ? false : (seen.add(item.id), true)));
  const time = (item: DownloadItem) => { const at = Date.parse(item.takenAt); return Number.isFinite(at) ? at : Number.MAX_SAFE_INTEGER; };
  return unique.sort((a, b) => time(a) - time(b) || a.id.localeCompare(b.id));
}

export const itemBytes = (item: DownloadItem): number => (item.bytes && item.bytes > 0 ? item.bytes : SIZE_HINT[item.kind ?? "momen"]);

/** Cuts the photos into parts by count and by bytes; a photo larger than a part's byte limit still gets a part of its own. */
export function planParts(input: readonly DownloadItem[], rules: { photosPerPart: number; bytesPerPart: number } = DOWNLOAD_RULES): Plan {
  const items = orderItems(input);
  const parts: Part[] = [];
  let current: DownloadItem[] = [];
  let bytes = 0;
  let firstSeq = 1;
  const close = () => {
    if (!current.length) return;
    parts.push({ index: parts.length + 1, items: current, firstSeq, bytes });
    firstSeq += current.length;
    current = []; bytes = 0;
  };
  for (const item of items) {
    const size = itemBytes(item);
    if (current.length >= rules.photosPerPart || (current.length > 0 && bytes + size > rules.bytesPerPart)) close();
    current.push(item);
    bytes += size;
  }
  close();
  return { items, parts, bytes: parts.reduce((sum, part) => sum + part.bytes, 0) };
}

/** "120 MB", "1,4 GB", "800 KB": a rounded size for the sheets (the language's own decimal mark is added by the caller's formatter). */
export function sizeUnits(bytes: number): { value: number; unit: "KB" | "MB" | "GB" } {
  if (bytes >= 1024 ** 3) return { value: Math.round((bytes / 1024 ** 3) * 10) / 10, unit: "GB" };
  if (bytes >= 1024 ** 2) return { value: bytes >= 100 * 1024 ** 2 ? Math.round(bytes / 1024 ** 2 / 10) * 10 : Math.round(bytes / 1024 ** 2), unit: "MB" };
  return { value: Math.max(1, Math.round(bytes / 1024)), unit: "KB" };
}
