import { afterEach, describe, expect, it, vi } from "vitest";

const heicTo = vi.fn(async () => new Blob(["jpeg-bytes"], { type: "image/jpeg" }));
vi.mock("heic-to/next", () => ({ heicTo }));

const { decodeFile, PhotoProblem } = await import("./compress");
const { ensureDisplayableFile } = await import("@/lib/main-wam/momen/heic");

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
});
