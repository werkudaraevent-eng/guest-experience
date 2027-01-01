import { afterEach, describe, expect, it, vi } from "vitest";

const heicTo = vi.fn(async () => new Blob(["jpeg-bytes"], { type: "image/jpeg" }));
vi.mock("heic-to/next", () => ({ heicTo }));

const { decodeFile, PhotoProblem } = await import("./compress");
const { ensureDisplayableFile, hasHeicBytes, readPickedPhoto } = await import("@/lib/main-wam/momen/heic");

afterEach(() => {
  vi.unstubAllGlobals();
  heicTo.mockClear();
});

const fakeBitmap = () => ({ width: 1200, height: 1600, close: vi.fn() });

describe("HEIC decoding and conversion", () => {
  it("uses native createImageBitmap on HEIC (e.g. iPhone Safari) without loading heic-to/next", async () => {
    const createImageBitmap = vi.fn(async () => fakeBitmap());
    vi.stubGlobal("createImageBitmap", createImageBitmap);
    const file = new File(["heic-data"], "IMG_001.HEIC", { type: "image/heic" });
    const pic = await decodeFile(file);
    expect(pic.width).toBe(1200);
    expect(pic.height).toBe(1600);
    expect(heicTo).not.toHaveBeenCalled();
    pic.close();

    const displayable = await ensureDisplayableFile(file);
    expect(displayable).toBe(file);
    expect(heicTo).not.toHaveBeenCalled();
  });

  it("converts HEIC via heic-to/next at quality 0.92 when browser cannot decode HEIC natively", async () => {
    const createImageBitmap = vi.fn(async (input: File) => {
      if (input.name.toLowerCase().endsWith(".heic") || input.type === "image/heic") {
        throw new Error("Unsupported HEIC");
      }
      return fakeBitmap();
    });
    vi.stubGlobal("createImageBitmap", createImageBitmap);
    const file = new File(["heic-data"], "IMG_002.HEIC", { type: "image/heic" });

    const pic = await decodeFile(file);
    expect(heicTo).toHaveBeenCalledTimes(1);
    expect(heicTo).toHaveBeenCalledWith(expect.objectContaining({ blob: file, type: "image/jpeg", quality: 0.92 }));
    expect(pic.width).toBe(1200);
    pic.close();

    const displayable = await ensureDisplayableFile(file);
    expect(displayable.type).toBe("image/jpeg");
    expect(displayable.name).toBe("IMG_002.jpg");
  });

  it("throws PhotoProblem for an unreadable non-HEIC file without calling heic-to/next", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => { throw new Error("bad image"); }));
    vi.stubGlobal("URL", { ...URL, createObjectURL: () => "blob:bad", revokeObjectURL: vi.fn() });
    class BrokenImage {
      src = "";
      decode() { return Promise.reject(new Error("decode failed")); }
    }
    vi.stubGlobal("Image", BrokenImage);

    await expect(decodeFile(new File(["bad"], "broken.jpg", { type: "image/jpeg" }))).rejects.toBeInstanceOf(PhotoProblem);
    expect(heicTo).not.toHaveBeenCalled();
  });

  const ftyp = (brand: string, ...more: string[]) => {
    const text = `ftyp${brand}\0\0\0\0${more.join("")}`;
    return new Uint8Array([0, 0, 0, text.length + 4, ...[...text].map(char => char.charCodeAt(0))]);
  };

  it("knows HEIC by its content, and leaves AVIF and JPEG alone", () => {
    expect(hasHeicBytes(ftyp("heic", "mif1", "heic"))).toBe(true);
    expect(hasHeicBytes(ftyp("mif1", "heic"))).toBe(true);
    expect(hasHeicBytes(ftyp("avif", "mif1"))).toBe(false);
    expect(hasHeicBytes(ftyp("mif1", "avif"))).toBe(false);
    expect(hasHeicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(false);
    expect(hasHeicBytes(new Uint8Array())).toBe(false);
  });

  it("converts a HEIC photo the phone named .jpg, for the preview and for the sending", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async (input: File) => {
      if (hasHeicBytes(new Uint8Array(await input.arrayBuffer()))) throw new Error("Unsupported HEIC");
      return fakeBitmap();
    }));
    const file = new File([ftyp("heic", "mif1")], "IMG_003.jpg", { type: "image/jpeg" });
    const shown = await readPickedPhoto(file);
    expect(heicTo).toHaveBeenCalledTimes(1);
    expect(shown.name).toBe("IMG_003.jpg");
    expect(await shown.text()).toBe("jpeg-bytes");
    (await decodeFile(file)).close();
    expect(heicTo).toHaveBeenCalledTimes(2);
  });

  it("copies a picked photo at once, and says so when the phone does not let it be read", async () => {
    const file = new File(["isi"], "a.jpg", { type: "image/jpeg", lastModified: 5 });
    const copy = await readPickedPhoto(file);
    expect(copy).not.toBe(file);
    expect([await copy.text(), copy.name, copy.type, copy.lastModified]).toEqual(["isi", "a.jpg", "image/jpeg", 5]);
    const gone = new File(["isi"], "b.jpg", { type: "image/jpeg" });
    gone.arrayBuffer = () => Promise.reject(new DOMException("gone", "NotReadableError"));
    await expect(readPickedPhoto(gone)).rejects.toThrow();
  });
});
