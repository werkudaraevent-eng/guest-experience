/*
 * The capture time of a photo (EXIF DateTimeOriginal), read from the original and written into the 2560 px copy
 * (docs/main-wam/KONTRAK.md, keputusan 43). The browser's canvas writes a JPEG without EXIF, so the time the camera
 * recorded would be lost: the portal reads it from the original file, and this small writer puts it back as a
 * minimal EXIF segment (orientation 1: the pixels are already upright, DateTime, DateTimeOriginal,
 * DateTimeDigitized and, when the camera knew it, the time zone offset). Pure, no DOM: the portal and the tests share it.
 */

export type ExifTime = {
  /** "2027:01:05 09:12:33", as EXIF writes it: the camera's own clock, no zone. */
  text: string;
  /** "+07:00" when the camera recorded the zone (OffsetTimeOriginal); otherwise null. */
  offset: string | null;
};

const TIME = /^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}$/;
const OFFSET = /^[+-]\d{2}:\d{2}$/;

/** WIB: the event is in Kota Batu, so a camera clock without a recorded zone is read as WIB. */
export const DEFAULT_OFFSET = "+07:00";

/* ── Reading ──────────────────────────────────────────────────────────────────────────────────── */

type Tiff = { view: DataView; little: boolean; start: number; end: number };

const ascii = (bytes: Uint8Array, from: number, to: number) => { let out = ""; for (let i = from; i < to && i < bytes.length; i++) out += String.fromCharCode(bytes[i]); return out; };

/** Where the TIFF block of a JPEG's EXIF segment starts, or null. */
function jpegTiff(bytes: Uint8Array): { start: number; end: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) { at += 1; continue; } // fill byte
    if (marker === 0xda || marker === 0xd9) return null; // image data starts: no EXIF before it
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { at += 2; continue; }
    const length = (bytes[at + 2] << 8) | bytes[at + 3];
    if (length < 2) return null;
    if (marker === 0xe1 && ascii(bytes, at + 4, at + 10) === "Exif\0\0") return { start: at + 10, end: Math.min(bytes.length, at + 2 + length) };
    at += 2 + length;
  }
  return null;
}

/** A TIFF header (II*\0 or MM\0*) with a believable first-IFD offset. */
const isTiffHeader = (bytes: Uint8Array, at: number) => {
  if (at + 8 > bytes.length) return false;
  const little = bytes[at] === 0x49 && bytes[at + 1] === 0x49 && bytes[at + 2] === 0x2a && bytes[at + 3] === 0;
  const big = bytes[at] === 0x4d && bytes[at + 1] === 0x4d && bytes[at + 2] === 0 && bytes[at + 3] === 0x2a;
  if (!little && !big) return false;
  const offset = little ? bytes[at + 4] | (bytes[at + 5] << 8) | (bytes[at + 6] << 16) | (bytes[at + 7] << 24) : (bytes[at + 4] << 24) | (bytes[at + 5] << 16) | (bytes[at + 6] << 8) | bytes[at + 7];
  return offset >= 8 && offset < 0x10000;
};

/** HEIC (and other boxes): the Exif item is a TIFF block, found by its header, "Exif" first when there is one. */
function scanTiff(bytes: Uint8Array): { start: number; end: number } | null {
  const limit = Math.min(bytes.length - 8, 8 * 1024 * 1024);
  for (let at = 0; at < limit; at++) {
    if (bytes[at] === 0x45 && bytes[at + 1] === 0x78 && bytes[at + 2] === 0x69 && bytes[at + 3] === 0x66) {
      for (let tiff = at + 4; tiff < at + 16 && tiff < bytes.length; tiff++) if (isTiffHeader(bytes, tiff)) return { start: tiff, end: bytes.length };
    }
  }
  for (let at = 0; at < limit; at++) if (isTiffHeader(bytes, at) && (bytes[at] === bytes[at + 1])) {
    // Only a header whose first IFD parses as one with an EXIF pointer or a date counts (random bytes rarely do).
    if (readTime({ view: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), little: bytes[at] === 0x49, start: at, end: bytes.length })) return { start: at, end: bytes.length };
  }
  return null;
}

const typeSize: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 7: 1 };

/** Every entry of the IFD at `offset` (relative to the TIFF start). */
function entries(tiff: Tiff, offset: number): { tag: number; type: number; count: number; valueAt: number }[] {
  const { view, little, start, end } = tiff;
  const base = start + offset;
  if (base + 2 > end || base < start) return [];
  const count = view.getUint16(base, little);
  const out: { tag: number; type: number; count: number; valueAt: number }[] = [];
  for (let index = 0; index < count && index < 200; index++) {
    const at = base + 2 + index * 12;
    if (at + 12 > end) break;
    const type = view.getUint16(at + 2, little);
    const items = view.getUint32(at + 4, little);
    const size = (typeSize[type] ?? 1) * items;
    const valueAt = size <= 4 ? at + 8 : start + view.getUint32(at + 8, little);
    if (valueAt < start || valueAt + size > end) continue;
    out.push({ tag: view.getUint16(at, little), type, count: items, valueAt });
  }
  return out;
}

const textOf = (bytes: Uint8Array, valueAt: number, count: number) => ascii(bytes, valueAt, valueAt + count).replace(/\0+$/, "").trim();

function readTime(tiff: Tiff): ExifTime | null {
  const { view, little, start } = tiff;
  const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  if (start + 8 > tiff.end) return null;
  const first = view.getUint32(start + 4, little);
  const root = entries(tiff, first);
  const exifPointer = root.find(entry => entry.tag === 0x8769);
  const exif = exifPointer ? entries(tiff, view.getUint32(exifPointer.valueAt, little)) : [];
  const find = (list: typeof root, tag: number) => { const entry = list.find(item => item.tag === tag && item.type === 2); return entry ? textOf(bytes, entry.valueAt, entry.count) : null; };
  const text = [find(exif, 0x9003), find(exif, 0x9004), find(root, 0x0132)].find(value => value && TIME.test(value));
  if (!text) return null;
  const offset = find(exif, 0x9011) ?? find(exif, 0x9010);
  return { text, offset: offset && OFFSET.test(offset) ? offset : null };
}

/** The capture time of a photo from its first bytes (a JPEG's EXIF segment, or a HEIC's Exif item), or null when it has none. */
export function readExifTime(bytes: Uint8Array): ExifTime | null {
  try {
    const found = jpegTiff(bytes) ?? scanTiff(bytes);
    if (!found || found.end - found.start < 12) return null;
    const little = bytes[found.start] === 0x49;
    return readTime({ view: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), little, start: found.start, end: found.end });
  } catch {
    return null;
  }
}

/**
 * The orientation (EXIF tag 0x0112, 1 to 8) a JPEG's EXIF segment records, or null when it has none. A photo whose pixels still
 * need turning keeps its number when the time is added (insertExifTime), so it does not suddenly show sideways.
 */
export function readExifOrientation(bytes: Uint8Array): number | null {
  try {
    const found = jpegTiff(bytes);
    if (!found || found.end - found.start < 12) return null;
    const little = bytes[found.start] === 0x49;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const tiff: Tiff = { view, little, start: found.start, end: found.end };
    const entry = entries(tiff, view.getUint32(found.start + 4, little)).find(item => item.tag === 0x0112 && item.type === 3 && item.count === 1);
    const value = entry ? view.getUint16(entry.valueAt, little) : 0;
    return value >= 1 && value <= 8 ? value : null;
  } catch {
    return null;
  }
}

/** "2027:01:05 09:12:33" + "+07:00" → "2027-01-05T09:12:33+07:00" (the zone defaults to WIB); null when it is not a real time. */
export function exifTimeToIso(time: ExifTime, fallback = DEFAULT_OFFSET): string | null {
  const [date, clock] = time.text.split(" ");
  const iso = `${date.replace(/:/g, "-")}T${clock}${time.offset ?? fallback}`;
  return Number.isFinite(Date.parse(iso)) ? iso : null;
}

/** An instant as the camera would have written it in a zone: "2027:01:05 09:12:33" (default WIB), for a file that had no EXIF time. */
export function exifTimeOfInstant(instant: Date | number, offset = DEFAULT_OFFSET): ExifTime {
  const sign = offset.startsWith("-") ? -1 : 1;
  const minutes = sign * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  const shifted = new Date((typeof instant === "number" ? instant : instant.getTime()) + minutes * 60_000);
  const pad = (value: number) => String(value).padStart(2, "0");
  const text = `${shifted.getUTCFullYear()}:${pad(shifted.getUTCMonth() + 1)}:${pad(shifted.getUTCDate())} ${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`;
  return { text, offset };
}

/* ── Writing ──────────────────────────────────────────────────────────────────────────────────── */

/** A string as EXIF stores it: ASCII and a closing zero. */
const withNul = (value: string) => { const out = new Uint8Array(value.length + 1); for (let i = 0; i < value.length; i++) out[i] = value.charCodeAt(i) & 0x7f; return out; };

/**
 * The EXIF segment (APP1, with its marker) for a time: little-endian TIFF, IFD0 {Orientation 1, DateTime, pointer to
 * the Exif IFD}, Exif IFD {DateTimeOriginal, DateTimeDigitized, OffsetTimeOriginal}. About 130 bytes.
 */
export function buildExifSegment(time: ExifTime, orientation = 1): Uint8Array {
  if (!TIME.test(time.text)) throw new Error("Waktu EXIF tidak valid.");
  if (!Number.isInteger(orientation) || orientation < 1 || orientation > 8) throw new Error("Orientasi EXIF tidak valid.");
  const stamp = withNul(time.text); // 20 bytes
  const zone = time.offset && OFFSET.test(time.offset) ? withNul(time.offset) : null; // 7 bytes
  const rootCount = 3, exifCount = zone ? 3 : 2;
  const rootAt = 8;
  const rootSize = 2 + rootCount * 12 + 4;
  const rootData = rootAt + rootSize; // the DateTime string
  const exifAt = rootData + stamp.length;
  const exifSize = 2 + exifCount * 12 + 4;
  const exifData = exifAt + exifSize; // the two stamps, then the zone
  const total = exifData + stamp.length * 2 + (zone?.length ?? 0);
  const tiff = new Uint8Array(total);
  const view = new DataView(tiff.buffer);
  tiff.set([0x49, 0x49, 0x2a, 0x00]);
  view.setUint32(4, rootAt, true);
  const entry = (at: number, tag: number, type: number, count: number, value: number) => {
    view.setUint16(at, tag, true); view.setUint16(at + 2, type, true); view.setUint32(at + 4, count, true);
    if (type === 3) view.setUint16(at + 8, value, true); else view.setUint32(at + 8, value, true);
  };
  view.setUint16(rootAt, rootCount, true);
  entry(rootAt + 2, 0x0112, 3, 1, orientation); // Orientation (1 = upright, the canvas's pixels already are)
  entry(rootAt + 14, 0x0132, 2, stamp.length, rootData);
  entry(rootAt + 26, 0x8769, 4, 1, exifAt);
  tiff.set(stamp, rootData);
  view.setUint16(exifAt, exifCount, true);
  entry(exifAt + 2, 0x9003, 2, stamp.length, exifData);
  entry(exifAt + 14, 0x9004, 2, stamp.length, exifData + stamp.length);
  tiff.set(stamp, exifData);
  tiff.set(stamp, exifData + stamp.length);
  if (zone) { entry(exifAt + 26, 0x9011, 2, zone.length, exifData + stamp.length * 2); tiff.set(zone, exifData + stamp.length * 2); }
  const body = 6 + tiff.length;
  const segment = new Uint8Array(4 + body);
  segment.set([0xff, 0xe1, (body + 2) >> 8, (body + 2) & 0xff]);
  segment.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4);
  segment.set(tiff, 10);
  return segment;
}

/**
 * A JPEG with its EXIF time set: any EXIF segment it had is dropped and the new one goes after the JFIF segment (or straight
 * after the start marker). The rest of the file is untouched, byte for byte. A file that is not a JPEG is refused.
 */
export function insertExifTime(jpeg: Uint8Array, time: ExifTime, orientation = 1): Uint8Array {
  if (jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error("Bukan berkas JPEG.");
  const segment = buildExifSegment(time, orientation);
  const kept: Uint8Array[] = [];
  let at = 2;
  let jfif: Uint8Array | null = null;
  // Segments before the image data: keep them, except an EXIF one; the JFIF segment stays first.
  while (at + 4 <= jpeg.length && jpeg[at] === 0xff && jpeg[at + 1] !== 0xda) {
    const marker = jpeg[at + 1];
    if (marker === 0xff) { at += 1; continue; }
    const length = (jpeg[at + 2] << 8) | jpeg[at + 3];
    if (length < 2 || at + 2 + length > jpeg.length) break;
    const part = jpeg.subarray(at, at + 2 + length);
    const isExif = marker === 0xe1 && ascii(jpeg, at + 4, at + 10) === "Exif\0\0";
    if (marker === 0xe0 && at === 2 && ascii(jpeg, at + 4, at + 8) === "JFIF") jfif = part;
    else if (!isExif) kept.push(part);
    at += 2 + length;
  }
  const parts: Uint8Array[] = [new Uint8Array([0xff, 0xd8]), ...(jfif ? [jfif] : []), segment, ...kept, jpeg.subarray(at)];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let cursor = 0;
  for (const part of parts) { out.set(part, cursor); cursor += part.length; }
  return out;
}
