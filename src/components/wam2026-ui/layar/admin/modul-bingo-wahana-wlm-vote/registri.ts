import type { EntriAdmin } from "../../tipe";
import { BukaWrapped } from "./BukaWrapped";
import { NightBingo } from "./NightBingo";
import { PengaturanAiBingo } from "./PengaturanAiBingo";
import { PoinWlm } from "./PoinWlm";
import { Vote } from "./Vote";
import { Wahana } from "./Wahana";

/** Bagian registri admin untuk subfolder modul-bingo-wahana-wlm-vote (desain 34b). Digabung di ../registri.ts. */

const BINGO = "modul-acara/night-bingo";
const WAHANA = "modul-acara/wahana";
const WLM = "modul-acara/poin-wlm";
const VOTE = "modul-acara/vote";
/** Buka Wrapped di bawah Poin WLM: sama-sama urusan sesudah acara, tab Poin WLM tetap menyala. */
const WRAPPED = `${WLM}/buka-wrapped`;

export const LAYAR_MODUL_B: EntriAdmin[] = [
  { pola: BINGO, judul: "Night Bingo · daftar 16 misi", komponen: NightBingo, frame: "95425" },
  { pola: BINGO, judul: "Night Bingo · ubah misi", komponen: NightBingo, frame: "95803", contoh: `${BINGO}?keadaan=ubah` },
  { pola: BINGO, judul: "Night Bingo · misi baru", komponen: NightBingo, frame: "115121", contoh: `${BINGO}?keadaan=baru` },
  { pola: BINGO, judul: "Night Bingo · papan belum seimbang", komponen: NightBingo, frame: "96315", contoh: `${BINGO}?keadaan=belum-seimbang` },
  { pola: BINGO, judul: "Night Bingo · hapus misi", komponen: NightBingo, frame: "96697", contoh: `${BINGO}?keadaan=hapus` },
  { pola: BINGO, judul: "Night Bingo · kosong", komponen: NightBingo, frame: "97085", contoh: `${BINGO}?keadaan=kosong` },
  { pola: `${BINGO}/pengaturan-ai`, judul: "Night Bingo · pengaturan AI", komponen: PengaturanAiBingo, frame: "114749" },

  { pola: WAHANA, judul: "Wahana Jatim Park 1 · daftar", komponen: Wahana, frame: "97177" },
  { pola: WAHANA, judul: "Wahana Jatim Park 1 · ubah wahana", komponen: Wahana, frame: "97520", contoh: `${WAHANA}?keadaan=ubah` },
  { pola: WAHANA, judul: "Wahana Jatim Park 1 · gagal simpan", komponen: Wahana, frame: "116006", contoh: `${WAHANA}?keadaan=gagal-simpan` },
  { pola: WAHANA, judul: "Wahana Jatim Park 1 · tambah wahana", komponen: Wahana, frame: "115637", contoh: `${WAHANA}?keadaan=baru` },
  { pola: WAHANA, judul: "Wahana Jatim Park 1 · hapus wahana", komponen: Wahana, frame: "98008", contoh: `${WAHANA}?keadaan=hapus` },
  { pola: WAHANA, judul: "Wahana Jatim Park 1 · kosong", komponen: Wahana, frame: "98361", contoh: `${WAHANA}?keadaan=kosong` },

  { pola: WLM, judul: "Kirim poin ke WLM · siap dikirim", komponen: PoinWlm, frame: "98453" },
  { pola: WLM, judul: "Kirim poin ke WLM · konfirmasi kirim", komponen: PoinWlm, frame: "98595", contoh: `${WLM}?keadaan=konfirmasi-kirim` },
  { pola: WLM, judul: "Kirim poin ke WLM · terkirim", komponen: PoinWlm, frame: "98747", contoh: `${WLM}?keadaan=terkirim` },
  { pola: WLM, judul: "Kirim poin ke WLM · konfirmasi urungkan", komponen: PoinWlm, frame: "98889", contoh: `${WLM}?keadaan=konfirmasi-urungkan` },
  { pola: WLM, judul: "Kirim poin ke WLM · gagal terkirim", komponen: PoinWlm, frame: "99041", contoh: `${WLM}?keadaan=gagal` },
  { pola: WLM, judul: "Kirim poin ke WLM · belum bisa dikirim", komponen: PoinWlm, frame: "99188", contoh: `${WLM}?keadaan=belum-bisa` },
  { pola: WRAPPED, judul: "Buka Wrapped · belum dibuka", komponen: BukaWrapped, frame: "12441" },

  { pola: VOTE, judul: "Vote · daftar", komponen: Vote, frame: "109896" },
  { pola: VOTE, judul: "Vote · sesi baru", komponen: Vote, frame: "110090", contoh: `${VOTE}?keadaan=sesi-baru` },
  { pola: VOTE, judul: "Vote · ubah Karaoke, cara menilai", komponen: Vote, frame: "110458", contoh: `${VOTE}?keadaan=ubah-karaoke` },
  { pola: VOTE, judul: "Vote · ubah Karaoke, pemilih dan hasil", komponen: Vote, frame: "110825", contoh: `${VOTE}?keadaan=ubah-karaoke-pemilih` },
  { pola: VOTE, judul: "Vote · hapus sesi", komponen: Vote, frame: "111194", contoh: `${VOTE}?keadaan=hapus` },
  { pola: VOTE, judul: "Vote · duplikat", komponen: Vote, frame: "111398", contoh: `${VOTE}?keadaan=duplikat` },
  { pola: VOTE, judul: "Vote · kosong", komponen: Vote, frame: "111620", contoh: `${VOTE}?keadaan=kosong` },
  { pola: VOTE, judul: "Vote · memuat", komponen: Vote, frame: "111702", contoh: `${VOTE}?keadaan=memuat` },
  { pola: VOTE, judul: "Vote · gagal simpan", komponen: Vote, frame: "111808", contoh: `${VOTE}?keadaan=gagal-simpan` },
];
