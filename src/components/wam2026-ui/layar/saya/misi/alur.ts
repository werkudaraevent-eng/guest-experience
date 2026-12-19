/*
 * Ingatan alur kirim bukti selama sesi demo (tanpa DB): tag yang dipilih di Tandai anggota dan misi yang sudah dikirim.
 * Shell aplikasi tetap terpasang saat pindah layar, jadi nilai modul ini bertahan sampai halaman dimuat ulang.
 */
const tag = new Map<string, string[]>();
const kiriman = new Map<string, { jam: string }>();

export function simpanTag(misi: string, orang: string[]) {
  tag.set(misi, orang);
}

export function ambilTag(misi: string): string[] | undefined {
  return tag.get(misi);
}

export function catatKiriman(misi: string, jam: string) {
  kiriman.set(misi, { jam });
}

export function ambilKiriman(misi: string): { jam: string } | undefined {
  return kiriman.get(misi);
}

/** Untuk tes. */
export function kosongkanAlur() {
  tag.clear();
  kiriman.clear();
}
