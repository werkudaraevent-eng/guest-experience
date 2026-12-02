import { DEFAULT_OFFSET, exifTimeOfInstant, insertExifTime, readExifOrientation, readExifTime } from "@/lib/main-wam/fotografer/exif";
import { captureStamp } from "./names";

/*
 * Puts the capture time into a saved photo (docs/main-wam/KONTRAK.md, keputusan 46). A phone's gallery sorts a photo by the time
 * inside the file (EXIF DateTimeOriginal), not by the name: iOS Photos reads it when a photo is saved from the share sheet, Android's
 * gallery reads it when it indexes the Downloads folder. A participant's Momen copy comes from a canvas and has no EXIF, so the
 * time is written into it here; a photographer's 2560 px copy already carries its own time (the portal wrote it) and is returned as it
 * is: never a second EXIF block, never a time replaced. Any trouble returns the bytes that came in, untouched.
 */

const isJpeg = (bytes: Uint8Array) => bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8;

/**
 * The same photo with its capture time (+07:00, WIB) written as EXIF DateTimeOriginal, DateTime and DateTimeDigitized plus
 * OffsetTimeOriginal, when the file has no capture time. A file that already has one, a file that is not a JPEG, a time that is not
 * believable, and anything that goes wrong are all answered with the very same bytes. A file whose EXIF has no time keeps its
 * orientation; its other EXIF entries (camera make, GPS) are replaced by the small block (a Momen or portal copy carries none).
 */
export function stampCaptureTime(bytes: Uint8Array, takenAt: string | number | Date | null | undefined): Uint8Array {
  try {
    if (!isJpeg(bytes)) return bytes;
    const stamp = captureStamp(takenAt);
    if (!stamp) return bytes;
    if (readExifTime(bytes)) return bytes;
    const time = exifTimeOfInstant(stamp.at, DEFAULT_OFFSET);
    const out = insertExifTime(bytes, time, readExifOrientation(bytes) ?? 1);
    // A last look before trusting it: still a JPEG, still ending the way it did, and the time reads back.
    const readBack = readExifTime(out);
    const sameEnd = out[out.length - 2] === bytes[bytes.length - 2] && out[out.length - 1] === bytes[bytes.length - 1];
    return isJpeg(out) && sameEnd && readBack?.text === time.text ? out : bytes;
  } catch {
    return bytes;
  }
}
