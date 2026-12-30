import { mcLine, phonesFrom, RECAP_TITLES, recapBlocked, recapHeadline, type RecapBoard, type RecapGame, type RecapTeam, type RecapTile, type RecapTv, type RecapView } from "./rekap";

/* The sample of a game's recap, for mode demo and /dev-preview only: made-up results, the repo's own sample photos. */

const NAMES = ["OPUS", "HAIKU", "CARBON", "NEON", "ASTRA", "LUNA"];
const MISSIONS = ["Aero Test", "Matterhorn", "Mega Mix", "Maze of Horror", "Rumah Hantu", "Berburu Hantu", "Gravitron", "Drop N' Twist", "Flying Swinger"];
const PHOTOS = ["bingo-sky-conqueror", "bingo-candid-duo", "bingo-sharpshooter", "bingo-street-food", "bingo-lampion-check", "bukti-candid-duo", "bukti-speed-gravity", "bukti-sharpshooter", "bukti-street-food"].map(name => `/dev/wam2026-ui/${name}.jpg`);
export type RecapSampleState = "jalan" | "habis" | "selesai" | "diumumkan";

const bingoTeam = (index: number, done: number, waiting: number, finishedAt: string | null): RecapTeam => ({
  number: index + 1, name: NAMES[index], headline: `${done} dari 9 misi sah`, short: `${done} dari 9 misi`, finishedAt, waiting,
  facts: [{ label: "Garis jadi", value: done === 9 ? "8 (+800 poin)" : done > 6 ? "3 (+300 poin)" : done > 4 ? "1 (+100 poin)" : "Belum ada" }, { label: "Poin kelompok", value: (done * 150 + (done === 9 ? 1300 : done > 6 ? 300 : done > 4 ? 100 : 0)).toLocaleString("id-ID") }],
  tiles: MISSIONS.map((title, at): RecapTile => { const state = at < done ? "sah" : at < done + waiting ? "dicek" : "kosong"; return { id: `${index}-${at}`, title, state, photo: state === "kosong" ? null : PHOTOS[(at + index) % PHOTOS.length] }; }),
});

function teamsOf(game: RecapGame, state: RecapSampleState): RecapTeam[] {
  if (game === "night-bingo" || game === "wahana") {
    const day = "2027-01-06T", done = state === "jalan" ? [9, 5, 6, 4, 7, 3] : [9, 8, 9, 6, 9, 7], at = [`${day}19:12:00+07:00`, null, `${day}19:31:00+07:00`, null, `${day}19:36:00+07:00`, null];
    const teams = NAMES.map((_, i) => bingoTeam(i, done[i], state === "jalan" ? [0, 1, 1, 0, 0, 2][i] : state === "habis" ? [0, 0, 0, 2, 0, 1][i] : 0, done[i] === 9 ? at[i] : null));
    return game === "night-bingo" ? teams : teams.map((team, i) => ({ ...team, headline: `${done[i]} wahana sah`, short: `${done[i]} wahana`, finishedAt: null, facts: team.facts.slice(1), tiles: team.tiles.filter(tile => tile.state !== "kosong") }));
  }
  return NAMES.map((name, i): RecapTeam => ({
    number: i + 1, name, finishedAt: null, waiting: 0, tiles: [],
    ...(game === "guess-the-spot" ? { headline: `${9 - (i % 3)} dari 10 orang ikut main`, short: `${9 - (i % 3)} dari 10 orang`, facts: [{ label: "Tebakan masuk", value: `${70 - i * 4}` }, { label: "Poin kelompok", value: `${640 - i * 35}` }] }
      : game === "karaoke" ? { headline: `Peringkat ${i + 1} dari 6`, short: `Peringkat ${i + 1}`, facts: [{ label: "Tampil", value: "2 kali" }, { label: "Nilai", value: `${91 - i * 2}%` }] }
        : { headline: i < 3 ? `Juara umum ${i + 1}` : "1 medali", short: `${Math.max(1, 3 - i)} medali`, facts: [{ label: "Renang", value: `Juara ${(i % 3) + 1}` }] }),
  }));
}
const sumOf = (game: RecapGame, teams: RecapTeam[]) => ({
  teams: teams.length, rounds: 2, finished: teams.filter(team => team.finishedAt).length,
  total: game === "olympics" ? 3 : game === "guess-the-spot" ? 360 : teams.reduce((sum, team) => sum + team.tiles.filter(tile => tile.state === "sah").length, 0),
});

export function sampleRecapBoard(game: RecapGame, state: RecapSampleState): RecapBoard {
  const teams = teamsOf(game, state), sum = sumOf(game, teams), waiting = teams.reduce((count, team) => count + team.waiting, 0);
  const checks = game === "night-bingo" || game === "wahana"
    ? [{ label: "Foto menunggu dicek", value: waiting ? `${waiting} foto` : "Tidak ada", wait: waiting > 0 }, ...(game === "night-bingo" ? [{ label: "Kelompok selesai semua misi", value: `${sum.finished} dari 6`, wait: false }] : [])]
    : [];
  const phase = state === "jalan" ? "jalan" : "selesai", at = "2027-01-06T19:52:00+07:00";
  return {
    game, phase, closedAt: phase === "selesai" ? "2027-01-06T19:40:00+07:00" : null, rehearsal: false, sample: true, checks, blocked: recapBlocked(game, phase, checks), mc: mcLine(game, sum), teams,
    told: state === "diumumkan" ? { at, onTv: true, phonesAt: new Date(phonesFrom(game, { at, seenAt: at })).toISOString() } : null,
  };
}

export function sampleRecapView(game: RecapGame, number = 2): RecapView {
  const teams = teamsOf(game, "selesai");
  return {
    game, title: RECAP_TITLES[game], headline: recapHeadline(game, sumOf(game, teams)), team: teams[number - 1], favorit: game === "karaoke" ? "ASTRA" : null,
    mine: game === "guess-the-spot" ? [{ label: "Guess the Spot", value: "5 tebakan, 320 poin" }] : [],
    ranking: game === "karaoke" || game === "olympics" ? teams.map((team, i) => ({ number: team.number, name: team.name, rank: i + 1, value: team.facts.at(-1)!.value })) : [],
  };
}

export function sampleRecapTv(game: RecapGame): RecapTv {
  const teams = teamsOf(game, "selesai");
  return { at: "2027-01-06T19:52:00+07:00", title: RECAP_TITLES[game], headline: recapHeadline(game, sumOf(game, teams)), teams: teams.map(({ number, name, tiles }) => ({ number, name, photo: tiles[0] ? { id: tiles[0].id, url: tiles[0].photo! } : null })) };
}
