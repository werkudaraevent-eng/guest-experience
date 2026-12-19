import type { EntriLayar } from "../tipe";
import { LAYAR_BINGO } from "./bingo/registri";
import { LAYAR_GTS } from "./gts/registri";
import { LAYAR_KARAOKE } from "./karaoke/registri";
import { LAYAR_KUIS } from "./kuis/registri";
import { LAYAR_WAHANA } from "./wahana/registri";

/**
 * Registri area game: Guess the Spot, Night Bingo, Karaoke dan Vote, Wahana, Kuis (layar peserta).
 * Tiap game punya registri sendiri di subfoldernya; berkas ini hanya menggabungkan.
 * Kartu Beranda (KartuBerandaGts, KartuBerandaBingo, KartuBerandaKaraoke, vote/KartuBerandaVote,
 * KartuBerandaWahana) diekspor dari subfolder masing-masing, tidak didaftarkan di sini.
 */
export const LAYAR_GAME: EntriLayar[] = [...LAYAR_GTS, ...LAYAR_BINGO, ...LAYAR_KARAOKE, ...LAYAR_WAHANA, ...LAYAR_KUIS];
