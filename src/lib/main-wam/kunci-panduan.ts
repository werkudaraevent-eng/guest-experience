import { BINGO_FULL_POINTS, BINGO_LINE_POINTS } from "./bingo";
import { CLUE_WORTH } from "./gts-clue";
import { KARAOKE_SCORE_MAX } from "./karaoke";
import type { LockGame } from "./kunci";
import { WAHANA_HOLD_MINUTES, WAHANA_RIDES_PER_PERSON } from "./wahana";

/*
 * What a locked game may tell: how it is played, in general words, with pictures of the real screens holding sample
 * data (public/wam/cara-main). This file is in the browser of everyone who opens a locked game, so it never names a real
 * question, clue, person, mission, or what a vote is about and judged on.
 */

export type GuideStep = { title: string; text: string; image?: { src: string; width: number; height: number; alt: string } };
export type GameGuide = { about: string; steps: readonly GuideStep[]; points: string };

const shot = (name: string, width: number, height: number, alt: string) => ({ src: `/wam/cara-main/${name}.webp`, width, height, alt });

export const GAME_GUIDES: Record<LockGame, GameGuide> = {
  "guess-the-spot": {
    about: "Dua game untuk dimainkan sendiri di HP selama di kereta: Guess the Spot dan Guess the Person.",
    steps: [
      { title: "Guess the Spot: susun fotonya", text: "Ketuk dua keping untuk menukar tempatnya. Kalau buntu, intip foto aslinya.", image: shot("gts-susun", 688, 688, "Contoh foto yang masih acak dalam kotak-kotak") },
      { title: "Tebak nama tempatnya", text: "Pilih satu dari 4 nama. Jawaban hanya bisa dikirim sekali per foto.", image: shot("gts-tebak", 696, 584, "Contoh empat pilihan nama tempat") },
      { title: "Guess the Person: kenali rekanmu", text: `Baca clue-nya, lalu ketik namanya. Clue pertama bernilai ${CLUE_WORTH[0]} poin, dan setiap clue baru mengurangi nilainya.`, image: shot("gts-orang", 764, 628, "Contoh satu clue dan kolom untuk mengetik nama") },
    ],
    points: "Makin cepat dan tepat, makin besar poinnya. Hasilmu dirata-rata menjadi poin kelompok.",
  },
  karaoke: {
    about: "Tiap kelompok tampil bergiliran, dan semua orang ikut menilai dari HP.",
    steps: [
      { title: "Tonton penampilannya", text: "Urutan tampil ditentukan roda di layar panggung. Penilaian dibuka panitia saat kelompok itu tampil." },
      { title: "Geser nilainya, lalu kirim", text: `Beri nilai 1 sampai ${KARAOKE_SCORE_MAX}. Masih bisa diubah selama penilaian dibuka.`, image: shot("karaoke-nilai", 628, 256, "Contoh penggeser nilai untuk satu kelompok") },
      { title: "Lanjut ke kelompok berikutnya", text: "Layarmu berganti sendiri. Peserta tidak menilai kelompoknya sendiri.", image: shot("karaoke-urutan", 696, 560, "Contoh daftar urutan tampil") },
    ],
    points: "Nilai tidak ditampilkan di HP. Juaranya diumumkan di panggung.",
  },
  "night-bingo": {
    about: "Satu papan bingo untuk satu kelompok. Tiap kotak adalah misi foto di BNS.",
    steps: [
      { title: "Pilih satu kotak", text: "Ketuk kotaknya untuk membaca misinya dan syarat fotonya.", image: shot("bns-papan", 494, 624, "Contoh papan bingo dengan beberapa kotak yang sudah sah") },
      { title: "Kerjakan bareng, lalu kirim fotonya", text: "Satu anggota cukup mengirim satu foto untuk kelompok. Foto yang belum sesuai bisa diulang.", image: shot("bns-misi", 732, 248, "Contoh satu misi dengan tombol untuk mengirim foto") },
      { title: "Bentuk garis lurus", text: `Kotak yang sah menyala. Satu garis lurus menambah ${BINGO_LINE_POINTS} poin, papan penuh menambah ${BINGO_FULL_POINTS}.`, image: shot("bns-garis", 494, 416, "Contoh satu garis bingo yang sudah jadi") },
    ],
    points: "Semua poinnya masuk ke kelompok.",
  },
  wahana: {
    about: "Naik wahana bersama kelompok, kumpulkan poin sebelum waktunya habis.",
    steps: [
      { title: "Ambil slot wahana", text: `Tiap orang boleh naik ${WAHANA_RIDES_PER_PERSON} wahana berbeda. Satu slot dipegang ${WAHANA_HOLD_MINUTES} menit.`, image: shot("wahana-slot", 732, 312, "Contoh satu wahana dengan tombol Ambil slot wahana") },
      { title: "Naik, dan minta teman memotret", text: "Pemotret berdiri di luar pagar, lalu mengirim fotonya lewat Kamera untuk teman." },
      { title: "Pilih wahana berikutnya", text: "Slotmu lepas sesudah foto terkirim. Lihat wahana yang slotnya masih ada.", image: shot("wahana-daftar", 748, 460, "Contoh daftar wahana dengan sisa slotnya") },
    ],
    points: "Poin masuk ke kelompok setelah foto disetujui panitia, sekali untuk tiap wahana.",
  },
  vote: {
    about: "Beri nilai dari HP saat panitia membuka vote.",
    steps: [
      { title: "Tunggu vote dibuka", text: "Kamu mendapat notifikasi, dan vote-nya muncul di Beranda." },
      { title: "Beri nilai 1 sampai 5", text: "1 paling rendah, 5 paling tinggi. Isi semua pilihan.", image: shot("vote-nilai", 764, 608, "Contoh dua kelompok dengan pilihan nilai 1 sampai 5") },
      { title: "Kirim", text: "Nilaimu masih bisa diubah selama vote dibuka." },
    ],
    points: "Hasilnya diumumkan panitia.",
  },
  misi: {
    about: "Misi foto selama WAM, untuk kelompok dan untuk dirimu sendiri.",
    steps: [
      { title: "Pilih misi", text: "Misi kelompok cukup dikirim satu orang. Misi mandiri kamu kerjakan sendiri.", image: shot("misi-daftar", 712, 460, "Contoh daftar misi dengan poinnya") },
      { title: "Ambil foto dari aplikasi", text: "Foto dari galeri tidak bisa dipakai. Syaratnya tertulis di tiap misi.", image: shot("misi-syarat", 748, 600, "Contoh satu misi dengan syarat fotonya") },
      { title: "Tunggu diperiksa", text: "Kalau ditolak, kirim ulang selama batas kirim masih ada." },
    ],
    points: "Poin masuk setelah fotonya disetujui.",
  },
  kuis: {
    about: "Kuis bersama. Soalnya tampil di layar besar, jawabannya diketuk di HP.",
    steps: [
      { title: "Ikut saat kuis dimulai", text: "Kamu mendapat notifikasi, lalu masuk dengan nama tokoh." },
      { title: "Baca soal di layar besar, jawab di HP", text: "Pilih satu dari empat jawaban. Makin cepat menjawab benar, makin besar nilainya.", image: shot("kuis-jawab", 764, 620, "Contoh empat pilihan jawaban di HP") },
    ],
    points: "Pemenangnya diumumkan sesudah soal terakhir.",
  },
};
