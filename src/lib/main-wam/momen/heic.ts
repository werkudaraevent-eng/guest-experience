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

export async function convertHeicToJpeg(file: File, quality = 0.92): Promise<File> {
  const { heicTo } = await import("heic-to/next");
  const blob = await heicTo({ blob: file, type: "image/jpeg", quality });
  const base = file.name.replace(/\.(heic|heif)$/i, "") || "foto";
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
  if (!isHeicFile(file)) return file;
  try {
    const probe = await createImageBitmap(file, { imageOrientation: "from-image" });
    probe.close();
    return file;
  } catch {
    return convertHeicToJpeg(file, 0.92);
  }
}
