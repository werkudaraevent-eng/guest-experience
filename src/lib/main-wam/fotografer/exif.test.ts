import { describe, expect, it } from "vitest";
import { buildExifSegment, DEFAULT_OFFSET, exifTimeOfInstant, exifTimeToIso, insertExifTime, readExifOrientation, readExifTime } from "./exif";

/*
 * The capture time of a photographer's photo: read from the original (JPEG EXIF, big or little endian; a HEIC's Exif item) and written
 * back into the 2560 px copy, whose canvas has no EXIF. Built by hand here so no photo file is needed.
 */

const bytes = (...parts: (number | number[] | Uint8Array)[]) => Uint8Array.from(parts.flatMap(part => (typeof part === "number" ? [part] : Array.from(part))));
const ascii = (text: string) => Array.from(text, char => char.charCodeAt(0));

/** What a canvas writes: start marker, a JFIF segment, a quantisation table stand-in, start of scan, some data, end marker. */
const canvasJpeg = () => bytes(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, ascii("JFIF"), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xdb, 0x00, 0x04, 0x01, 0x02, 0xff, 0xda, 0x00, 0x04, 0x00, 0x00, 0x11, 0x22, 0x33, 0xff, 0xd9);

/** A camera's EXIF in big endian (Canon, Nikon): IFD0 {Make, ExifIFD}, ExifIFD {DateTimeOriginal, OffsetTimeOriginal}. */
function cameraExif(time: string, offset?: string) {
  const stamp = [...ascii(time), 0];
  const zone = offset ? [...ascii(offset), 0] : null;
  const exifCount = zone ? 2 : 1;
  const root = 8, rootSize = 2 + 12 + 4;
  const exifAt = root + rootSize;
  const data = exifAt + 2 + exifCount * 12 + 4;
  const be32 = (value: number) => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
  const be16 = (value: number) => [(value >>> 8) & 255, value & 255];
  const entry = (tag: number, type: number, count: number, value: number[]) => [...be16(tag), ...be16(type), ...be32(count), ...value];
  const tiff = [
    0x4d, 0x4d, 0x00, 0x2a, ...be32(root),
    ...be16(1), ...entry(0x8769, 4, 1, be32(exifAt)), ...be32(0),
    ...be16(exifCount), ...entry(0x9003, 2, stamp.length, be32(data)), ...(zone ? entry(0x9011, 2, zone.length, be32(data + stamp.length)) : []), ...be32(0),
    ...stamp, ...(zone ?? []),
  ];
  const body = [...ascii("Exif"), 0, 0, ...tiff];
  return bytes(0xff, 0xd8, 0xff, 0xe1, ...be16(body.length + 2), body, 0xff, 0xda, 0, 4, 0, 0, 0xff, 0xd9);
}

describe("reading the capture time", () => {
  it("reads DateTimeOriginal and the zone from a big-endian camera JPEG", () => {
    expect(readExifTime(cameraExif("2027:01:05 09:12:33", "+07:00"))).toEqual({ text: "2027:01:05 09:12:33", offset: "+07:00" });
  });

  it("has no zone when the camera did not write one", () => {
    expect(readExifTime(cameraExif("2027:01:06 18:00:01"))).toEqual({ text: "2027:01:06 18:00:01", offset: null });
  });

  it("finds nothing in a JPEG without EXIF, in garbage, and in something too short", () => {
    expect(readExifTime(canvasJpeg())).toBeNull();
    expect(readExifTime(bytes(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12))).toBeNull();
    expect(readExifTime(bytes())).toBeNull();
    expect(readExifTime(bytes(0xff, 0xd8))).toBeNull();
  });

  it("never reads a time that is not shaped like one", () => {
    expect(readExifTime(cameraExif("2027-01-05 09:12:33"))).toBeNull();
    expect(readExifTime(cameraExif("0000:00:00 00:00:xx"))).toBeNull();
  });

  it("survives an EXIF block that points outside itself", () => {
    const broken = cameraExif("2027:01:05 09:12:33");
    // Cut the file inside the EXIF block: the reader must answer null, not throw.
    expect(readExifTime(broken.subarray(0, 40))).toBeNull();
  });

  it("finds the Exif item of a HEIC (a box file) by its TIFF header", () => {
    const tiff = cameraExif("2027:01:07 07:30:00", "+07:00");
    const start = tiff.indexOf(0x4d);
    const exif = tiff.subarray(start, tiff.length - 6);
    const heic = bytes(0, 0, 0, 0x18, ascii("ftypheic"), 0, 0, 0, 0, ascii("mif1heic"), new Array(64).fill(0x20), ascii("Exif"), 0, 0, exif, new Array(32).fill(0));
    expect(readExifTime(heic)).toEqual({ text: "2027:01:07 07:30:00", offset: "+07:00" });
  });
});

describe("writing it back", () => {
  it("builds a segment the reader reads back, with the zone", () => {
    const written = insertExifTime(canvasJpeg(), { text: "2027:01:05 09:12:33", offset: "+07:00" });
    expect(readExifTime(written)).toEqual({ text: "2027:01:05 09:12:33", offset: "+07:00" });
  });

  it("writes without a zone when there is none", () => {
    const written = insertExifTime(canvasJpeg(), { text: "2027:01:05 09:12:33", offset: null });
    expect(readExifTime(written)).toEqual({ text: "2027:01:05 09:12:33", offset: null });
  });

  it("puts the segment after the JFIF segment and leaves every other byte alone", () => {
    const original = canvasJpeg();
    const written = insertExifTime(original, { text: "2027:01:05 09:12:33", offset: "+07:00" });
    const segment = buildExifSegment({ text: "2027:01:05 09:12:33", offset: "+07:00" });
    // SOI, the JFIF segment (2 + 16 bytes), the new segment, then the rest exactly as it was.
    expect(Array.from(written.subarray(0, 20))).toEqual(Array.from(original.subarray(0, 20)));
    expect(Array.from(written.subarray(20, 20 + segment.length))).toEqual(Array.from(segment));
    expect(Array.from(written.subarray(20 + segment.length))).toEqual(Array.from(original.subarray(20)));
  });

  it("replaces an EXIF segment the file already had, never keeping two", () => {
    const first = insertExifTime(canvasJpeg(), { text: "2027:01:05 09:12:33", offset: "+07:00" });
    const second = insertExifTime(first, { text: "2027:01:06 10:00:00", offset: null });
    expect(readExifTime(second)).toEqual({ text: "2027:01:06 10:00:00", offset: null });
    const count = Array.from(second).filter((value, index) => value === 0xff && second[index + 1] === 0xe1).length;
    expect(count).toBe(1);
  });

  it("works on a JPEG with no JFIF segment too, and keeps it a JPEG", () => {
    const bare = bytes(0xff, 0xd8, 0xff, 0xdb, 0, 4, 1, 2, 0xff, 0xda, 0, 4, 0, 0, 9, 0xff, 0xd9);
    const written = insertExifTime(bare, { text: "2027:01:05 09:12:33", offset: null });
    expect(written[0]).toBe(0xff); expect(written[1]).toBe(0xd8); expect(written[2]).toBe(0xff); expect(written[3]).toBe(0xe1);
    expect(written.at(-2)).toBe(0xff); expect(written.at(-1)).toBe(0xd9);
    expect(readExifTime(written)).not.toBeNull();
  });

  it("refuses what is not a JPEG, and a time that is not a time", () => {
    expect(() => insertExifTime(bytes(1, 2, 3, 4), { text: "2027:01:05 09:12:33", offset: null })).toThrow();
    expect(() => buildExifSegment({ text: "kemarin", offset: null })).toThrow();
  });

  it("states the orientation as upright, so the copy is never turned twice", () => {
    const segment = buildExifSegment({ text: "2027:01:05 09:12:33", offset: null });
    // Orientation (0x0112, SHORT, 1) is the first entry of IFD0, little endian: 12 01 03 00 01 00 00 00 01 00.
    const at = Array.from(segment).findIndex((value, index) => value === 0x12 && segment[index + 1] === 0x01 && segment[index + 2] === 0x03);
    expect(at).toBeGreaterThan(0);
    expect(segment[at + 8]).toBe(1);
  });
});

describe("the time as an instant", () => {
  it("makes an ISO time with the camera's zone, WIB when it recorded none", () => {
    expect(exifTimeToIso({ text: "2027:01:05 09:12:33", offset: "+07:00" })).toBe("2027-01-05T09:12:33+07:00");
    expect(exifTimeToIso({ text: "2027:01:05 09:12:33", offset: null })).toBe("2027-01-05T09:12:33" + DEFAULT_OFFSET);
    expect(exifTimeToIso({ text: "2027:01:05 09:12:33", offset: "-05:00" })).toBe("2027-01-05T09:12:33-05:00");
    expect(Date.parse(exifTimeToIso({ text: "2027:01:05 09:12:33", offset: null })!)).toBe(Date.parse("2027-01-05T02:12:33Z"));
  });

  it("refuses a day that does not exist", () => {
    expect(exifTimeToIso({ text: "2027:13:45 09:12:33", offset: null })).toBeNull();
  });

  it("writes an instant as the camera would have, in WIB", () => {
    expect(exifTimeOfInstant(Date.parse("2027-01-05T02:12:33Z"))).toEqual({ text: "2027:01:05 09:12:33", offset: "+07:00" });
    expect(exifTimeOfInstant(Date.parse("2027-01-05T20:00:00Z"))).toEqual({ text: "2027:01:06 03:00:00", offset: "+07:00" });
  });
});

describe("the orientation of a photo (kept when the time is added, keputusan 46)", () => {
  const time = { text: "2027-01-06 10:02:15".replace(/-/g, ":"), offset: "+07:00" };

  it("is written as 1 (upright) unless a photo says otherwise, and reads back from what was written", () => {
    expect(readExifOrientation(insertExifTime(canvasJpeg(), time))).toBe(1);
    for (const orientation of [1, 3, 6, 8]) expect(readExifOrientation(insertExifTime(canvasJpeg(), time, orientation))).toBe(orientation);
    expect(readExifTime(insertExifTime(canvasJpeg(), time, 6))).toEqual(time);
  });

  it("refuses an orientation that is not 1 to 8", () => {
    for (const bad of [0, 9, 1.5, -1, Number.NaN]) expect(() => buildExifSegment(time, bad)).toThrow();
  });

  it("is null for a photo with no EXIF, a camera EXIF without the tag, garbage and a cut-off block", () => {
    expect(readExifOrientation(canvasJpeg())).toBeNull();
    expect(readExifOrientation(cameraExif("2027:01:05 09:12:33"))).toBeNull();
    expect(readExifOrientation(bytes(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12))).toBeNull();
    expect(readExifOrientation(insertExifTime(canvasJpeg(), time, 6).subarray(0, 24))).toBeNull();
    expect(readExifOrientation(bytes())).toBeNull();
  });
});

