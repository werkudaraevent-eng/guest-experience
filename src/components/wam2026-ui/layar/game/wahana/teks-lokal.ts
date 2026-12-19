/*
 * Teks dari desain halaman 23 yang belum ada (atau berbeda) di data/game-wahana.ts.
 * Desain menang; usulan pindah ke data ada di laporan agen.
 */

// 77679 P01: data menulis "17 wahana sah · rata-rata 338 dari 10 anggota"
export const RINGKAS_BERANDA = (wahanaSah: number, rata: number, bonus: number) => `${wahanaSah} wahana sah · ${rata} rata-rata + ${bonus} bonus jelajah`;
// 77747 P03 kartu skor, keadaan awal
export const RINGKAS_SKOR_AWAL = (rata: number, bonus: number) => `${rata} rata-rata + ${bonus} bonus jelajah`;
// 78014 P04a kartu skor, sesudah foto sah
export const RINGKAS_SKOR_SESUDAH = (rata: number, anggota: number) => `Rata-rata ${rata} dari ${anggota} anggota`;

export const TEKS = {
  eyebrowBeranda: "TANTANGAN WAHANA JATIM PARK 1",
  sapaan: "SELAMAT PAGI",
  ringkasHari: "Kam, 7 Jan · Jatim Park 1",
  poinTim: "poin tim",
  slotSekarang: (nama: string) => `Slotmu sekarang: ${nama}`,
  skorTim: "SKOR TIM",
  wahanaSah: "WAHANA SAH",
  bonusKompak: "Bonus kompak",
  bonusJelajah: "Bonus jelajah",
  kompakSisa: (n: number) => `${n} anggota lagi capai 2 wahana`,
  semua: "Semua",
  slotmu: "Slotmu",
  ketukFoto: "Ketuk untuk foto bukti",
  ketukTeman: "Ketuk untuk fotokan teman",
  kamuSelesai: "Kamu selesai",
  sisaSlot: (sisa: number, total: number) => `Sisa slot timmu: ${sisa} dari ${total}`,
  kuota: (n: number, maks: number) => `Kuota pribadimu: ${n} dari ${maks} wahana`,
  masihPegang: (nama: string) => `Kamu masih memegang slot ${nama}. Kirim foto atau lepas dulu.`,
  dihitung: "Dihitung",
  ditolak: "Ditolak",
  // P02
  poin: "Poin",
  lihatRincian: "Lihat rincian aturan",
  tutupRincian: "Tutup rincian aturan",
  pilihWahana: "Pilih wahana",
  aturanSlotTim: "Slot per wahana untuk satu tim",
  aturanSekaligus: "Slot yang boleh kamu pegang sekaligus",
  aturanBatas: "Batas memegang slot tanpa foto",
  // sheet bonus (116941, 116859)
  jelajahAturan: "Tim dapat +75 poin bila keempat tingkat tersentuh: Ekstrem, Adrenalin, Seru, dan Santai.",
  jelajahTercapai: "Sudah tercapai. Keempat tingkat sudah dinaiki anggota timmu.",
  kompakAturan: "Tim dapat +100 poin bila semua anggota sudah naik minimal 2 wahana.",
  kompakAjakan: "Ajak teman yang belum naik. Wahana Santai pun dihitung.",
  belumDua: (nama: string[]) => `Belum 2 wahana: ${nama.join(", ")}`,
  // kamera dan hasil
  diArea: "Di area Jatim Park 1",
  untuk: (wahana: string, teman: string) => `${wahana} · untuk ${teman}`,
  ambilUlang: "Ambil ulang",
  kirimBukti: "Kirim bukti",
  memeriksa: "Memeriksa foto",
  lanjutLihat: "Lanjut lihat wahana",
  sah: "Sah",
  disetujui: (jam: string) => `Disetujui otomatis · ${jam}`,
  poinDidapat: "POIN DIDAPAT",
  kembaliKeWahana: "Kembali ke wahana",
  fotoUlang: "Foto ulang",
  menungguPanitia: "Menunggu panitia",
  kirimUlang: (sisa: number, total: number) => `Slot tetap dipegang. Kesempatan kirim ulang: ${sisa} dari ${total}`,
} as const;
