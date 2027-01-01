/*
 * Bantuan dekode foto HEIC/HEIF dari iPhone agar tetap bisa dipratinjau, dikompresi,
 * dan diunggah ke R2 di semua browser (termasuk Chrome/Edge/Firefox/Android yang
 * tidak bisa membuka HEIC secara bawaan).
 *
 * Safari di iPhone membaca HEIC langsung lewat `createImageBitmap`, jadi `heic-to/next`
 * hanya dimuat secara dinamis (lazy import) saat browser gagal membuka berkas HEIC.
 */

export const isHeicFile = (file: { name: string; type: string }): boolean =>
  /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);

/* Merek di kotak "ftyp" awal berkas HEIF. AVIF memakai kotak yang sama tetapi dibuka semua browser. */
const HEIF_BRANDS = ["heic", "heix", "heim", "heis", "hevc", "hevx", "hevm", "hevs", "mif1", "msf1"];

/** Isi berkasnya HEIC, apa pun nama dan jenis yang disebut HP (`bytes` = awal berkas). */
export function hasHeicBytes(bytes: Uint8Array): boolean {
  const text = String.fromCharCode(...bytes.subarray(0, 64));
  if (text.slice(4, 8) !== "ftyp") return false;
  const size = (bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3];
  const brands = text.slice(8, Math.min(64, Math.max(12, size)));
  return HEIF_BRANDS.includes(brands.slice(0, 4)) && !/avif|avis/.test(brands);
}

/** HEIC menurut nama, jenis, atau isinya: sebagian HP Android memberi foto HEIC dengan nama .jpg. */
export async function isHeicContent(file: File): Promise<boolean> {
  if (isHeicFile(file)) return true;
  try { return hasHeicBytes(new Uint8Array(await file.slice(0, 64).arrayBuffer())); } catch { return false; }
}

export async function convertHeicToJpeg(file: File, quality = 0.92): Promise<File> {
  const { heicTo } = await import("heic-to/next");
  const blob = await heicTo({ blob: file, type: "image/jpeg", quality });
  const base = file.name.replace(/\.(heic|heif|jpe?g)$/i, "") || "foto";
  return new File([blob], `${base}.jpg`, {
    type: "image/jpeg",
    lastModified: file.lastModified,
  });
}

/**
 * Mengembalikan berkas yang bisa dirender di `<img>` / pratinjau.
 * Berkas non-HEIC dikembalikan apa adanya. Berkas HEIC yang didukung langsung oleh browser
 * (Safari iPhone) juga dikembalikan apa adanya; bila gagal, diubah ke JPEG dulu.
 */
export async function ensureDisplayableFile(file: File): Promise<File> {
  if (!(await isHeicContent(file))) return file;
  try {
    const probe = await createImageBitmap(file, { imageOrientation: "from-image" });
    probe.close();
    return file;
  } catch {
    return convertHeicToJpeg(file, 0.92);
  }
}

/**
 * Foto yang baru dipilih, siap dipratinjau dan dikirim. Isinya disalin ke memori saat itu juga: berkas dari galeri Android
 * (terutama yang masih di cloud) bisa tidak terbaca lagi sesudahnya, padahal pratinjau dan Kirim membacanya belakangan.
 * Melempar galat bila berkasnya tidak bisa dibaca atau HEIC-nya gagal diubah.
 */
export async function readPickedPhoto(file: File): Promise<File> {
  const copy = new File([await file.arrayBuffer()], file.name, { type: file.type, lastModified: file.lastModified });
  return ensureDisplayableFile(copy);
}
