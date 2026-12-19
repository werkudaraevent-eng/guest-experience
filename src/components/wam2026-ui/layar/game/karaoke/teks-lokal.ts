import { KARAOKE_INFO, KARAOKE_LIVE, KARAOKE_PENILAIAN_PENONTON, VOTE_KOSTUM, VOTE_IDE_TERBAIK } from "../../../data";
import { RUTE } from "../../rute";

/*
 * Teks desain 21 Karaoke Battle dan 21b Vote yang belum ada di data/. Angka diambil dari data supaya tetap satu sumber;
 * kalimat persis seperti di desain (salinan app-desain/game/karaoke). Usulan: pindahkan ke data/game-karaoke.ts dan game-vote.ts.
 */

export const POLA = {
  karaoke: RUTE.karaoke,
  karaokeTerisi: `${RUTE.karaoke}/terisi`,
  karaokeCara: `${RUTE.karaoke}/cara-penilaian`,
  karaokeKelompokmu: `${RUTE.karaoke}/kelompokmu-tampil`,
  karaokeTerkirim: `${RUTE.karaoke}/terkirim`,
  karaokeDitutup: `${RUTE.karaoke}/ditutup`,
  vote: RUTE.vote,
  voteGagal: `${RUTE.vote}/gagal`,
  voteTerkirim: `${RUTE.vote}/terkirim`,
  voteDitutup: `${RUTE.vote}/ditutup`,
  voteFoto: `${RUTE.vote}/foto-terbaik`,
  voteFotoBelum: `${RUTE.vote}/foto-terbaik/belum-dibuka`,
  voteIde: `${RUTE.vote}/ide-terbaik`,
} as const;

const L = KARAOKE_LIVE;

// 75080, 75181, 75283 P02a dan P02c
export const TEKS_PENILAIAN = {
  chip: `Penampilan ${L.urutan} dari 6 · vote dibuka`,
  info: `Sisa waktu ${L.sisa} · ${L.suara} dari ${L.penonton} penonton sudah menilai`,
  belum: "Belum dipilih",
  petunjukKosong: "Belum dipilih, geser untuk menilai",
  rataBelum: "Rata-rata muncul setelah ketiga kriteria terisi",
  rataAda: "Rata-rata penilaianmu",
  kirim: "Kirim penilaian",
  cara: "Cara penilaian",
  mengerti: "Mengerti",
} as const;

// 75352 P02b Kelompokmu sedang tampil
export const TEKS_KELOMPOKMU = {
  judul: "Kelompokmu sedang tampil",
  isi: "Penilaian diberikan BOD dan penonton dari 5 kelompok lain, jadi tetap adil.",
  chip: "Kamu tidak menilai kelompok sendiri",
  info: `Penampilan ${L.urutan} dari 6 · sisa ${L.sisa}`,
  catatan: "Hasil diumumkan di Award Night Hari 3 pukul 18.00.",
} as const;

// 75416 P03 Terkirim rahasia, 75541 P03b Vote ditutup
export const TEKS_TERKIRIM = {
  judul: "Penilaianmu terkirim secara rahasia",
  ubah: "Ubah penilaian",
  batas: `Bisa diubah selama vote dibuka, sisa ${KARAOKE_PENILAIAN_PENONTON.sisaUbah}`,
  suaraMasuk: "SUARA MASUK",
  suaraAkhir: "SUARA MASUK AKHIR",
  satuanPenonton: (penonton: number) => `dari ${penonton} penonton sudah menilai`,
  bod: `BOD ${L.bodMenilai} sudah menilai`,
  urutan: "Urutan tampil",
} as const;

// 109196 P03, 109433 P09, 108913 P06, 109316 P07, 109363 P08, 109265 P04, 108811 P05
export const TEKS_VOTE = {
  petunjukPilih: "Pilih satu peserta. Pilihanmu rahasia dan bisa diubah selama vote dibuka.",
  kirimPilihan: "Kirim pilihan",
  terkirim: "Pilihanmu terkirim secara rahasia",
  kamuMemilih: (nama: string) => `Kamu memilih ${nama} · ${VOTE_KOSTUM.pilihanYoga.jam}`,
  ubah: "Ubah pilihan",
  batas: `Bisa diubah selama vote dibuka, sisa ${VOTE_KOSTUM.pilihanYoga.sisaUbah}`,
  satuanPeserta: (dari: number) => `dari ${dari} peserta sudah memilih`,
  hasilMc: "Hasil dibuka MC di layar besar sesudah vote ditutup. Nilai tidak tampil di HP.",
  ditutupCatatan: "Hasil dibuka MC di layar besar. Vote ini tidak masuk klasemen WAM.",
  kembaliAgenda: "Kembali ke Agenda",
  aturanBelum: [
    { ikon: "users-three", judul: "Pemilih", isi: "Semua peserta" },
    { ikon: "list-checks", judul: "Cara menilai", isi: "Skala 1 sampai 5 untuk tiap foto" },
    { ikon: "lock-simple", judul: "Kelompokmu", isi: "Foto kelompokmu tidak ikut dinilai" },
  ],
  fotoJudul: (namaKelompok: string) => `Foto Kelompok ${namaKelompok}`,
  nilaimu: (n: number) => `Nilaimu ${n} dari 5`,
  belumDinilai: "Belum dinilai",
  sudahMenilai: (n: number, dari: number) => `Sudah menilai ${n} dari ${dari} foto`,
  kirimNilai: "Kirim nilai",
  /** Tidak ada frame terkirim untuk Foto terbaik dan Ide terbaik di desain; toast memakai kalimat P03 dan P06. */
  toastNilai: "Nilaimu terkirim secara rahasia",
  toastPenilaian: "Penilaianmu terkirim secara rahasia",
  ideChip: VOTE_IDE_TERBAIK.ide,
  ideJudul: "Ide Kelompok Paralayang",
  ideInfo: `Sisa waktu ${VOTE_IDE_TERBAIK.sisa} · BOD ${VOTE_IDE_TERBAIK.bodMenilai} sudah menilai`,
  /** 109265: desain menulis 1 dari 5 foto, kartu yang tampil hanya 2. */
  jumlahFoto: 5,
} as const;

/** Judul game di Top bar. */
export const JUDUL_KARAOKE = KARAOKE_INFO.nama;
