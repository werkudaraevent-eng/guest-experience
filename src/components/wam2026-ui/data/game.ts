import type { IdGame } from "./types";
import type { InfoGame } from "./game-tipe";
import { GTS_INFO } from "./game-gts";
import { BINGO_INFO } from "./game-bingo";
import { KARAOKE_INFO } from "./game-karaoke";
import { WAHANA_INFO } from "./game-wahana";
import { VOTE_INFO } from "./game-vote";
import { KUIS_INFO } from "./game-kuis";

/*
 * Pintu masuk data game WAM 2026. Mengekspor ulang tipe dan konstanta tiap game.
 * Urutan klasemen: Game 1 Guess the Spot, Game 2 Night Bingo, Game 3 Karaoke Battle, Game 4 Wahana Jatim Park 1.
 * Vote umum dan Kuis cadangan tidak bernomor dan tidak masuk klasemen.
 */

export * from "./game-tipe";
export * from "./game-gts";
export * from "./game-bingo";
export * from "./game-karaoke";
export * from "./game-wahana";
export * from "./game-vote";
export * from "./game-kuis";

// 09 Detail sesi (123089, 123218, 123374, 123510), 21b Vote, 25 Kuis
export const GAME: Record<IdGame, InfoGame> = {
  "guess-the-spot": GTS_INFO,
  "night-bingo": BINGO_INFO,
  "karaoke-battle": KARAOKE_INFO,
  wahana: WAHANA_INFO,
  vote: VOTE_INFO,
  kuis: KUIS_INFO,
};

/** Empat game klasemen, urut nomor. */
export const GAME_KLASEMEN: InfoGame[] = [GTS_INFO, BINGO_INFO, KARAOKE_INFO, WAHANA_INFO];
