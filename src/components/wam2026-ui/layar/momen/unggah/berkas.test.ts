import { describe, expect, it, vi } from "vitest";
import { GagalFoto, KUALITAS_JPEG, PESAN_GAGAL, TERIMA_FOTO, berkasHeic, perkecilFoto, terimaBerkas, ukuranBaru, type Kanvas } from "./berkas";

const berkas = (nama: string, tipe: string) => new File([new Uint8Array([1, 2, 3])], nama, { type: tipe });
const gambarPalsu = (lebar: number, tinggi: number, tutup = vi.fn()) => async () => ({ sumber: {} as CanvasImageSource, lebar, tinggi, tutup });

describe("berkas foto: penerimaan HEIC/HEIF", () => {
  it("accept input menyebut HEIC dan HEIF dengan tipe dan ekstensi", () => {
    for (const t of ["image/*", "image/heic", "image/heif", ".heic", ".heif"]) expect(TERIMA_FOTO.split(",")).toContain(t);
  });

  it("HEIC dikenali dari tipe maupun ekstensi (tipe kosong di sebagian browser)", () => {
    expect(berkasHeic({ name: "IMG_0001.HEIC", type: "image/heic" })).toBe(true);
    expect(berkasHeic({ name: "IMG_0002.heif", type: "" })).toBe(true);
    expect(berkasHeic({ name: "foto", type: "image/heif" })).toBe(true);
    expect(berkasHeic({ name: "IMG_0003.jpg", type: "image/jpeg" })).toBe(false);
    expect(terimaBerkas({ name: "IMG_0001.HEIC", type: "" })).toBe(true);
    expect(terimaBerkas({ name: "IMG_0001.heic", type: "application/octet-stream" })).toBe(true);
    expect(terimaBerkas({ name: "jadwal.pdf", type: "application/pdf" })).toBe(false);
  });

  it("sisi panjang diperkecil ke 1920, rasio tetap, foto kecil tidak diperbesar", () => {
    expect(ukuranBaru(4032, 3024)).toEqual({ lebar: 1920, tinggi: 1440 });
    expect(ukuranBaru(3024, 4032)).toEqual({ lebar: 1440, tinggi: 1920 });
    expect(ukuranBaru(800, 600)).toEqual({ lebar: 800, tinggi: 600 });
  });
});

describe("perkecilFoto", () => {
  it("HEIC 4032 x 3024 jadi JPEG 1920 x 1440 kualitas 0,82, gambar dilepas sesudahnya", async () => {
    const tutup = vi.fn();
    const dipanggil: { lebar: number; tinggi: number; tipe?: string; kualitas?: number } = { lebar: 0, tinggi: 0 };
    const kanvas: Kanvas = (lebar, tinggi) => {
      Object.assign(dipanggil, { lebar, tinggi });
      return {
        gambar: () => {},
        keBlob: async (tipe, kualitas) => { Object.assign(dipanggil, { tipe, kualitas }); return new Blob(["x"], { type: tipe }); },
      };
    };
    const hasil = await perkecilFoto(berkas("IMG_0001.HEIC", "image/heic"), { dekode: gambarPalsu(4032, 3024, tutup), kanvas });
    expect(hasil).toMatchObject({ lebar: 1920, tinggi: 1440 });
    expect(hasil.blob.type).toBe("image/jpeg");
    expect(dipanggil).toEqual({ lebar: 1920, tinggi: 1440, tipe: "image/jpeg", kualitas: KUALITAS_JPEG });
    expect(KUALITAS_JPEG).toBe(0.82);
    expect(tutup).toHaveBeenCalledOnce();
  });

  it("browser tidak bisa membaca HEIC: GagalFoto dengan pesan sopan tanpa istilah teknis", async () => {
    const janji = perkecilFoto(berkas("IMG_0001.HEIC", "image/heic"), { dekode: () => Promise.reject(new Error("decode")) });
    await expect(janji).rejects.toBeInstanceOf(GagalFoto);
    await expect(janji).rejects.toMatchObject({ alasan: "tidak-terbaca", message: PESAN_GAGAL["tidak-terbaca"] });
    expect(PESAN_GAGAL["tidak-terbaca"]).not.toMatch(/HEIC|decode|format|canvas|[—–!…]/i);
  });

  it("gambar berukuran nol dianggap tidak terbaca", async () => {
    await expect(perkecilFoto(berkas("a.heic", "image/heic"), { dekode: gambarPalsu(0, 0) })).rejects.toMatchObject({ alasan: "tidak-terbaca" });
  });

  it("bukan foto ditolak sebelum dibaca", async () => {
    const dekode = vi.fn();
    await expect(perkecilFoto(berkas("jadwal.pdf", "application/pdf"), { dekode })).rejects.toMatchObject({ alasan: "bukan-foto" });
    expect(dekode).not.toHaveBeenCalled();
  });

  it("kanvas gagal membuat JPEG: GagalFoto gagal-perkecil dan gambar tetap dilepas", async () => {
    const tutup = vi.fn();
    const kanvas: Kanvas = () => ({ gambar: () => {}, keBlob: async () => null });
    await expect(perkecilFoto(berkas("IMG.heic", ""), { dekode: gambarPalsu(3000, 2000, tutup), kanvas })).rejects.toMatchObject({ alasan: "gagal-perkecil" });
    expect(tutup).toHaveBeenCalledOnce();
  });
});
