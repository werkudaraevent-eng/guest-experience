/*
 * Foto dari galeri HP (revisi pemilik 19 Des): terima JPG, PNG, dan HEIC/HEIF dari iPhone, lalu perkecil ke JPEG
 * sebelum dipakai (sisi panjang 1920 px, kualitas 0,82). Tanpa pustaka tambahan: dekode lewat createImageBitmap,
 * atau <img> bila createImageBitmap tidak ada atau menolak berkasnya; Safari di iPhone bisa membaca HEIC.
 * Browser yang tidak bisa membaca berkasnya (mis. HEIC di Chrome Android) mendapat pesan yang jelas, bukan diam.
 */

/** Nilai `accept` input berkas: semua gambar, dan HEIC/HEIF disebut terang supaya iPhone dan Android menawarkannya. */
export const TERIMA_FOTO = "image/*,image/heic,image/heif,.heic,.heif";
export const SISI_PANJANG = 1920;
export const KUALITAS_JPEG = 0.82;

const EKSTENSI_FOTO = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

type InfoBerkas = { name: string; type: string };

/** Berkas HEIC/HEIF dari iPhone. Sebagian browser mengirim tipe kosong, jadi ekstensi ikut diperiksa. */
export function berkasHeic(f: InfoBerkas): boolean {
  return /^image\/hei[cf](-sequence)?$/i.test(f.type) || /\.hei[cf]$/i.test(f.name);
}

/** Berkas yang dianggap foto: tipe image/*, atau ekstensi foto bila tipenya kosong atau umum. */
export function terimaBerkas(f: InfoBerkas): boolean {
  if (f.type.startsWith("image/")) return true;
  return EKSTENSI_FOTO.test(f.name);
}

/** Ukuran sesudah diperkecil: sisi panjang paling besar `maks`, rasio tetap; foto kecil tidak diperbesar. */
export function ukuranBaru(lebar: number, tinggi: number, maks = SISI_PANJANG): { lebar: number; tinggi: number } {
  const panjang = Math.max(lebar, tinggi);
  if (panjang <= maks) return { lebar, tinggi };
  const k = maks / panjang;
  return { lebar: Math.max(1, Math.round(lebar * k)), tinggi: Math.max(1, Math.round(tinggi * k)) };
}

export type AlasanGagal = "bukan-foto" | "tidak-terbaca" | "gagal-perkecil";

/** Pesan untuk peserta: tanpa istilah teknis. */
export const PESAN_GAGAL: Record<AlasanGagal, string> = {
  "bukan-foto": "Berkas ini bukan foto. Pilih foto dari galeri HP.",
  "tidak-terbaca": "Foto ini belum bisa dibuka di HP ini. Coba pilih foto lain, atau ambil foto langsung dengan kamera.",
  "gagal-perkecil": "Foto belum bisa disiapkan. Coba sekali lagi, atau pilih foto lain.",
};

export class GagalFoto extends Error {
  readonly alasan: AlasanGagal;
  constructor(alasan: AlasanGagal) {
    super(PESAN_GAGAL[alasan]);
    this.name = "GagalFoto";
    this.alasan = alasan;
  }
}

export type GambarTerbaca = { sumber: CanvasImageSource; lebar: number; tinggi: number; tutup?: () => void };
export type Dekoder = (berkas: Blob) => Promise<GambarTerbaca>;
export type Kanvas = (lebar: number, tinggi: number) => {
  gambar: (sumber: CanvasImageSource) => void;
  keBlob: (tipe: string, kualitas: number) => Promise<Blob | null>;
};

function dekodeLewatImg(berkas: Blob): Promise<GambarTerbaca> {
  return new Promise((berhasil, gagal) => {
    const url = URL.createObjectURL(berkas);
    const img = new Image();
    const lepas = () => URL.revokeObjectURL(url);
    const batas = window.setTimeout(() => { lepas(); gagal(new Error("waktu habis")); }, 20000);
    img.onload = () => {
      window.clearTimeout(batas);
      berhasil({ sumber: img, lebar: img.naturalWidth, tinggi: img.naturalHeight, tutup: lepas });
    };
    img.onerror = () => {
      window.clearTimeout(batas);
      lepas();
      gagal(new Error("tidak terbaca"));
    };
    img.src = url;
  });
}

/** Dekoder bawaan: createImageBitmap (arah foto dari EXIF), lalu <img> sebagai cadangan. */
export const dekodeBawaan: Dekoder = async (berkas) => {
  if (typeof createImageBitmap === "function") {
    try {
      const b = await createImageBitmap(berkas, { imageOrientation: "from-image" });
      return { sumber: b, lebar: b.width, tinggi: b.height, tutup: () => b.close() };
    } catch {
      // Safari lama menolak opsi, atau format tidak dikenal createImageBitmap: coba lewat <img>.
    }
  }
  return dekodeLewatImg(berkas);
};

export const kanvasBawaan: Kanvas = (lebar, tinggi) => {
  const c = document.createElement("canvas");
  c.width = lebar;
  c.height = tinggi;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("kanvas tidak tersedia");
  return {
    gambar: (sumber) => {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(sumber, 0, 0, lebar, tinggi);
    },
    keBlob: (tipe, kualitas) => new Promise((selesai) => c.toBlob(selesai, tipe, kualitas)),
  };
};

export type FotoSiap = { blob: Blob; lebar: number; tinggi: number };

/** Baca satu berkas foto (termasuk HEIC) lalu perkecil ke JPEG. Gagal selalu berupa GagalFoto dengan pesan ramah. */
export async function perkecilFoto(berkas: File, opsi: { dekode?: Dekoder; kanvas?: Kanvas } = {}): Promise<FotoSiap> {
  const { dekode = dekodeBawaan, kanvas = kanvasBawaan } = opsi;
  if (!terimaBerkas(berkas)) throw new GagalFoto("bukan-foto");

  let gambar: GambarTerbaca;
  try {
    gambar = await dekode(berkas);
  } catch {
    throw new GagalFoto("tidak-terbaca");
  }
  try {
    if (!gambar.lebar || !gambar.tinggi) throw new GagalFoto("tidak-terbaca");
    const ukuran = ukuranBaru(gambar.lebar, gambar.tinggi);
    let blob: Blob | null;
    try {
      const k = kanvas(ukuran.lebar, ukuran.tinggi);
      k.gambar(gambar.sumber);
      blob = await k.keBlob("image/jpeg", KUALITAS_JPEG);
    } catch {
      throw new GagalFoto("gagal-perkecil");
    }
    if (!blob) throw new GagalFoto("gagal-perkecil");
    return { blob, ...ukuran };
  } finally {
    gambar.tutup?.();
  }
}
