/*
 * Data turunan untuk layar Misi (halaman 19). Sumber tetap data/misi.ts, data/orang.ts, data/rani.ts.
 * Penyesuaian lokal ke desain terbaru (salinan desain-ba) dicatat di sini dan diusulkan ke fondasi lewat laporan.
 */
import {
  MISI_KELOMPOK,
  MISI_MANDIRI,
  PAPAN_MISI,
  STATUS_MISI_COBAN_RONDO,
  STATUS_MISI_MANDIRI_RANI,
  STATUS_MISI_PARALAYANG,
  anggotaKelompok,
  cariKelompok,
  cariOrang,
  type IdKelompok,
  type Misi,
  type Orang,
  type StatusMisiKelompok,
  type SyaratMisi,
} from "../../../data";
import { ambilKiriman } from "./alur";

/** Pemisah titik tengah seperti desain ("A  ·  B"): spasi tak putus di dekat titik supaya tidak pecah baris. */
export const PISAH = " \u00a0·\u00a0 ";

/** Foto contoh dan bidik kamera: gambar KV yang dipakai desain di slot foto. */
export const FOTO_KV = "/dev/wam2026-ui/kv-shaping-tomorrow.jpg";

/*
 * Desain-ba [23111] [24350] [24709]: "Tag semua anggota" dan syarat "Tandai semua anggota" (kelompok 10 orang).
 * data/misi.ts masih "Tag 4 atau 5 orang" (kelompok 5 orang lama). Usul fondasi: ganti di data.
 */
const CHIP_LAMA = "Tag 4 atau 5 orang";
const CHIP_BARU = "Tag semua anggota";
const SYARAT_TANDAI_SEMUA: SyaratMisi = { judul: "Tandai semua anggota", isi: "Tandai semua teman sekelompok. Semua harus tampak di foto.", draf: true };

export function chipMisi(m: Misi): string[] {
  return m.chip.map((c) => (c === CHIP_LAMA ? CHIP_BARU : c));
}

const FOTO_LANGSUNG: SyaratMisi = {
  judul: "Foto langsung dari kamera",
  isi: "Ambil fotonya lewat kamera aplikasi, karena foto dari galeri tidak bisa dipakai.",
  draf: true,
};

/** Syarat di Detail misi. Misi tanpa `syaratDetail` di data memakai foto langsung, keterangan misi, dan jatah kirim. */
export function syaratMisi(m: Misi): SyaratMisi[] {
  if (m.syaratDetail) return m.syaratDetail.map((s) => (s.judul === "Tandai 4 atau 5 teman" ? SYARAT_TANDAI_SEMUA : s));
  const daftar: SyaratMisi[] = [FOTO_LANGSUNG, { judul: "Dinilai panitia", isi: m.keterangan }];
  if (m.maksKirim) daftar.push({ judul: `Maksimal ${m.maksKirim} kali kirim`, isi: `Satu kelompok punya ${m.maksKirim} kali kirim. Foto yang ditolak tetap dihitung.` });
  return daftar;
}

export function cariMisi(id: string): Misi | undefined {
  return MISI_KELOMPOK.find((m) => m.id === id) ?? MISI_MANDIRI.find((m) => m.id === id);
}

export type BarisMisi = { misi: Misi; st: StatusMisiKelompok };
export type KeadaanDaftar = "normal" | "offline" | "tanpa-kiriman" | "filter-kosong" | "baru-pindah";
export type TabMisi = "kelompok" | "mandiri";

/** Kiriman dari alur kirim bukti di sesi ini mengubah misi belum atau ditolak jadi menunggu. */
function tambahKiriman(st: StatusMisiKelompok): StatusMisiKelompok {
  const k = ambilKiriman(st.misi);
  if (!k || (st.status !== "belum" && st.status !== "ditolak")) return st;
  return { misi: st.misi, status: "menunggu", dikirimOleh: "rani", jamKirim: k.jam, percobaan: (st.percobaan ?? 0) + 1 };
}

// [23660] Kelompok tanpa kiriman: tiga kartu pertama seperti desain, sisanya urutan data.
const AWAL_TANPA_KIRIMAN = ["teman-sekamar", "foto-kelompok-lengkap", "teman-sebangku"];

export function kelompokDaftar(keadaan: KeadaanDaftar): IdKelompok {
  return keadaan === "baru-pindah" ? "coban-rondo" : "paralayang";
}

export function barisMisi(tab: TabMisi, keadaan: KeadaanDaftar): BarisMisi[] {
  if (tab === "mandiri") {
    return STATUS_MISI_MANDIRI_RANI.map((st) => ({ misi: MISI_MANDIRI.find((m) => m.id === st.misi)!, st }));
  }
  if (keadaan === "tanpa-kiriman" || keadaan === "filter-kosong") {
    const urut = [...AWAL_TANPA_KIRIMAN.map((id) => MISI_KELOMPOK.find((m) => m.id === id)!), ...MISI_KELOMPOK.filter((m) => !AWAL_TANPA_KIRIMAN.includes(m.id))];
    return urut.map((misi) => ({ misi, st: { misi: misi.id, status: misi.dibuka ? "terkunci" : "belum" } }));
  }
  const sumber = keadaan === "baru-pindah" ? STATUS_MISI_COBAN_RONDO : STATUS_MISI_PARALAYANG.map(tambahKiriman);
  return sumber.map((st) => ({ misi: MISI_KELOMPOK.find((m) => m.id === st.misi)!, st }));
}

export type Seksi = "belum" | "menunggu" | "berhasil";
export function seksiStatus(st: StatusMisiKelompok): Seksi {
  if (st.status === "menunggu") return "menunggu";
  if (st.status === "berhasil") return "berhasil";
  return "belum";
}

export const jumlahPoin = (baris: BarisMisi[]) => baris.reduce((n, b) => n + b.misi.poin, 0);

/** Status misi kelompok Paralayang di sesi ini (data plus kiriman dari alur). */
export function statusParalayang(id: string): StatusMisiKelompok | undefined {
  const st = STATUS_MISI_PARALAYANG.find((s) => s.misi === id);
  return st ? tambahKiriman(st) : undefined;
}

export function tambahanPanitia(k: IdKelompok): number {
  return PAPAN_MISI.baris.find((b) => b.kelompok === k)?.tambahan ?? 0;
}

/** Anggota yang tampil di kartu kelompok. Baru pindah: Rani di depan, lalu anggota Coban Rondo. */
export function anggotaKartu(k: IdKelompok, keadaan: KeadaanDaftar): Orang[] {
  const anggota = anggotaKelompok(k);
  return keadaan === "baru-pindah" ? [cariOrang("rani"), ...anggota] : anggota;
}

export { cariKelompok, cariOrang };

/* ---------- Tandai anggota ---------- */

export type ModeTandai = "semua" | "dua" | "lain";

/** Mode tandai dari misi: [24780] kelompok lain, [24709] semua anggota, [34514] dua teman. Misi lain tanpa langkah tandai. */
export function modeTandai(m: Misi): ModeTandai | null {
  if (m.id === "tiga-kelompok") return "lain";
  if (chipMisi(m).includes(CHIP_BARU)) return "semua";
  if (m.chip.some((c) => /^Tag 2 (anggota|orang)$/.test(c))) return "dua";
  return null;
}

/** Teman sekelompok Rani urut desain [24709]: Bagas, Sari, Dimas, Nanda, Raka, lalu sisanya. */
const URUT_DESAIN = ["bagas", "sari", "dimas", "nanda", "raka"];
export function temanSekelompok(): Orang[] {
  const teman = anggotaKelompok("paralayang").filter((o) => o.id !== "rani");
  return [...URUT_DESAIN.map((id) => teman.find((o) => o.id === id)!), ...teman.filter((o) => !URUT_DESAIN.includes(o.id))];
}

/*
 * [24780] calon dari kelompok lain: Wira (Coban Rondo), Putra (Kayutangan), Tari (Tugu), Ayu dan Citra (Jodipan).
 * "Tari" tidak ada di data/orang.ts; diganti anggota pertama Tugu di data (Dewi).
 */
export function calonKelompokLain(): Orang[] {
  return ["wira", "putra", "dewi", "ayu", "citra"].map((id) => cariOrang(id));
}
