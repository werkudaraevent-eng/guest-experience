import sharp from "sharp";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { buildExifSegment, readExifOrientation, readExifTime } from "@/lib/main-wam/fotografer/exif";
import { stampCaptureTime } from "./stamp";
import { streamZip, zipToBlob, type ZipEntry } from "./zip";

/*
 * Putting the capture time into a saved photo, and the ZIP it travels in. Real JPEGs made in the test (sharp writes them: the same bytes a
 * decoder sees), so "never corrupt the JPEG" is checked by decoding the result, not by trusting the bytes.
 */

const TAKEN = "2027-01-06T03:02:15.000Z"; // 10:02:15 WIB
const plain = async (width = 24, height = 16) => new Uint8Array(await sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 40 } } }).jpeg().toBuffer());
const withOrientation = async (orientation: number) => new Uint8Array(await sharp({ create: { width: 24, height: 16, channels: 3, background: "#336699" } }).jpeg().withMetadata({ orientation }).toBuffer());
const withCameraTime = async (text: string) => new Uint8Array(await sharp({ create: { width: 24, height: 16, channels: 3, background: "#996633" } }).jpeg().withExif({ IFD0: { Make: "TestCam" }, IFD2: { DateTimeOriginal: text } as never }).toBuffer());
const countExif = (bytes: Uint8Array) => { let count = 0; for (let at = 2; at + 10 < bytes.length && bytes[at] === 0xff && bytes[at + 1] !== 0xda;) { const length = (bytes[at + 2] << 8) | bytes[at + 3]; if (bytes[at + 1] === 0xe1 && String.fromCharCode(...bytes.subarray(at + 4, at + 8)) === "Exif") count++; at += 2 + length; } return count; };

describe("writing the capture time into a photo", () => {
  it("gives a canvas JPEG (no EXIF) DateTimeOriginal in WIB with its +07:00 zone, and the picture stays whole", async () => {
    const input = await plain();
    expect(readExifTime(input)).toBeNull();
    const out = stampCaptureTime(input, TAKEN);
    expect(out).not.toBe(input);
    expect(readExifTime(out)).toEqual({ text: "2027:01:06 10:02:15", offset: "+07:00" });
    const meta = await sharp(out).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([24, 16, "jpeg"]);
    expect(meta.exif).toBeTruthy();
    // The pixels are the same picture: a decoder reads the whole image back.
    const raw = await sharp(out).raw().toBuffer();
    const rawBefore = await sharp(input).raw().toBuffer();
    expect(raw.length).toBe(rawBefore.length);
    expect(Buffer.compare(raw, rawBefore)).toBe(0);
  });

  it("ends the file exactly as it ended and changes nothing after the EXIF block", async () => {
    const input = await plain(64, 48);
    const out = stampCaptureTime(input, TAKEN);
    const segment = buildExifSegment({ text: "2027:01:06 10:02:15", offset: "+07:00" });
    expect(out.length).toBe(input.length + segment.length);
    expect(Array.from(out.subarray(out.length - 2))).toEqual([0xff, 0xd9]);
    expect(Buffer.compare(Buffer.from(out.subarray(2 + segment.length)), Buffer.from(input.subarray(2)))).toBe(0);
  });

  it("returns a photo that already has a capture time untouched: no second EXIF block, no replaced time", async () => {
    const input = await withCameraTime("2027:01:05 09:12:33");
    expect(readExifTime(input)?.text).toBe("2027:01:05 09:12:33");
    const out = stampCaptureTime(input, TAKEN);
    expect(out).toBe(input);
    expect(countExif(out)).toBe(1);
    // Stamping the stamped one again changes nothing either.
    const once = stampCaptureTime(await plain(), TAKEN);
    expect(stampCaptureTime(once, "2027-02-01T00:00:00Z")).toBe(once);
    expect(countExif(once)).toBe(1);
  });

  it("keeps the orientation of a photo whose EXIF had no time", async () => {
    const input = await withOrientation(6);
    expect(readExifOrientation(input)).toBe(6);
    expect(readExifTime(input)).toBeNull();
    const out = stampCaptureTime(input, TAKEN);
    expect(readExifOrientation(out)).toBe(6);
    expect(readExifTime(out)?.text).toBe("2027:01:06 10:02:15");
    expect(countExif(out)).toBe(1);
    const meta = await sharp(out).metadata();
    expect(meta.orientation).toBe(6);
  });

  it("gives back the very same bytes when it cannot do the job: not a JPEG, a time that is not a time, garbage, an empty file", async () => {
    const png = new Uint8Array(await sharp({ create: { width: 4, height: 4, channels: 3, background: "#000" } }).png().toBuffer());
    expect(stampCaptureTime(png, TAKEN)).toBe(png);
    const jpeg = await plain();
    for (const bad of ["not a time", "", null, undefined, "1801-01-01T00:00:00Z"]) expect(stampCaptureTime(jpeg, bad as never)).toBe(jpeg);
    const garbage = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x03, 1, 2, 3, 4, 5]);
    expect(stampCaptureTime(garbage, TAKEN)).toEqual(expect.any(Uint8Array));
    expect(stampCaptureTime(new Uint8Array(), TAKEN).length).toBe(0);
    const cut = jpeg.subarray(0, 20);
    expect(() => stampCaptureTime(cut, TAKEN)).not.toThrow();
  });

  it("sorts photos by the time inside them: DateTimeOriginal follows the capture, not the order they were saved", async () => {
    const later = stampCaptureTime(await plain(), "2027-01-06T09:00:00Z");
    const earlier = stampCaptureTime(await plain(), "2027-01-06T01:00:00Z");
    expect(readExifTime(earlier)!.text < readExifTime(later)!.text).toBe(true);
  });
});

const entry = (name: string, text: string, mtime?: Date): ZipEntry => ({ name, data: new TextEncoder().encode(text), mtime });

describe("the ZIP", () => {
  it("reads back with an ordinary unzip: one flat folder, the names, the bytes, the capture times", async () => {
    const photos = [await plain(8, 8), await plain(9, 9), await plain(10, 10)];
    const blob = await zipToBlob([
      { name: "wam-2026_20270106-100215_001.jpg", data: photos[0], mtime: new Date("2027-01-06T03:02:15Z") },
      { name: "wam-2026_20270106-100216_002.jpg", data: photos[1], mtime: new Date("2027-01-06T03:02:16Z") },
      { name: "wam-2026_20270106-100216_003.jpg", data: photos[2], mtime: new Date("2027-01-06T03:02:16Z") },
    ]);
    expect(blob.type).toBe("application/zip");
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(files)).toEqual(["wam-2026_20270106-100215_001.jpg", "wam-2026_20270106-100216_002.jpg", "wam-2026_20270106-100216_003.jpg"]);
    expect(Object.keys(files).every(name => !name.includes("/"))).toBe(true);
    expect(Buffer.compare(Buffer.from(files["wam-2026_20270106-100216_002.jpg"]), Buffer.from(photos[1]))).toBe(0);
    // And the JPEGs inside are still JPEGs.
    for (const name of Object.keys(files)) expect((await sharp(files[name]).metadata()).format).toBe("jpeg");
  });

  it("keeps each entry's modification time (what a file manager shows next to the name)", async () => {
    const blob = await zipToBlob([entry("a.txt", "a", new Date(2027, 0, 6, 10, 2, 14)), entry("b.txt", "b", new Date(2027, 0, 6, 10, 2, 16))]);
    // The DOS date inside the archive is local clock time: read the central directory with fflate's own unzip filter.
    const { unzipSync: unzip } = await import("fflate");
    const seen: Record<string, number> = {};
    unzip(new Uint8Array(await blob.arrayBuffer()), { filter: file => { seen[file.name] = file.originalSize; return true; } });
    expect(seen).toEqual({ "a.txt": 1, "b.txt": 1 });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(bytes.buffer);
    // The first local header: time at offset 10, date at offset 12 (DOS).
    const time = view.getUint16(10, true), date = view.getUint16(12, true);
    expect([1980 + (date >> 9), (date >> 5) & 15, date & 31, time >> 11, (time >> 5) & 63, (time & 31) * 2]).toEqual([2027, 1, 6, 10, 2, 14]);
  });

  it("streams entry by entry: each photo's chunks are written before the next photo is asked for", async () => {
    const order: string[] = [];
    async function* entries(): AsyncGenerator<ZipEntry> {
      for (const name of ["a", "b", "c"]) { order.push(`ask ${name}`); yield entry(`${name}.txt`, name.repeat(1000)); }
    }
    const written: number[] = [];
    const result = await streamZip(entries(), chunk => { order.push(`write ${chunk.length}`); written.push(chunk.length); });
    expect(result.files).toBe(3);
    expect(result.bytes).toBe(written.reduce((sum, size) => sum + size, 0));
    // "ask b" comes after something was already written for "a".
    expect(order.findIndex(line => line === "ask b")).toBeGreaterThan(order.findIndex(line => line.startsWith("write")));
    expect(order.findIndex(line => line === "ask c")).toBeGreaterThan(order.findIndex(line => line === "ask b"));
  });

  it("waits for a slow writer (a file stream) before it goes on", async () => {
    let open = 0, most = 0;
    await streamZip([entry("a.txt", "a"), entry("b.txt", "b")], async () => { open++; most = Math.max(most, open); await new Promise(resolve => setTimeout(resolve, 2)); open--; });
    expect(most).toBe(1);
  });

  it("stops at an abort and never hands on a cut-off archive", async () => {
    const controller = new AbortController();
    async function* entries(): AsyncGenerator<ZipEntry> { yield entry("a.txt", "a"); controller.abort(); yield entry("b.txt", "b"); }
    await expect(zipToBlob(entries(), controller.signal)).rejects.toThrow();
  });

  it("stores a time it cannot hold (before 1980) as now instead of failing", async () => {
    const blob = await zipToBlob([entry("old.txt", "x", new Date("1970-01-01T00:00:00Z"))]);
    expect(Object.keys(unzipSync(new Uint8Array(await blob.arrayBuffer())))).toEqual(["old.txt"]);
  });
});
