"use client";

import type { CSSProperties } from "react";
import { cx } from "@/components/main-wam/ui";
import type { GtsLayar } from "@/lib/main-wam/layar";
import { CLUE_WORTH, GTS_COUNTDOWN_SEC } from "@/lib/main-wam/gts-clue";
import { Count, TeamBars, TimeLeft, TvFrame } from "./TvFrame";
import css from "./tv.module.css";

const GRID = 4;
/** Where each piece lies before it is placed, and the order they fall into place: fixed, so every TV shows the same board. */
const SHUFFLED = [6, 11, 0, 13, 9, 2, 15, 4, 1, 12, 7, 10, 14, 3, 8, 5];
const ORDER = [5, 10, 0, 15, 6, 9, 3, 12, 1, 14, 7, 8, 2, 13, 4, 11];

/** The board as it stands: `placed` pieces are home, the others lie shuffled among the places left. */
export function boardAt(placed: number): number[] {
  const home = new Set(ORDER.slice(0, placed));
  const loose = SHUFFLED.filter(piece => !home.has(piece));
  let next = 0;
  return Array.from({ length: GRID * GRID }, (_, place) => (home.has(place) ? place : loose[next++]));
}

/**
 * Layar TV Guess the Spot and Guess the Person. Guess the Spot: the KV cut into 16 pieces, which comes together as the whole room
 * answers levels (never one of the game's own spots, that would give an answer away). Guess the Person: what each clue is worth,
 * never a clue or a face. Participation per kelompok, no points.
 */
export function GtsTv({ view, left, stale }: { view: GtsLayar; left: number | null; stale?: boolean }) {
  const players = view.teams.reduce((sum, team) => sum + team.done, 0);
  const members = view.teams.reduce((sum, team) => sum + team.total, 0);
  const share = view.levelsTotal ? Math.min(1, view.levelsDone / view.levelsTotal) : 0;
  const placed = view.phase === "selesai" ? GRID * GRID : Math.floor(share * GRID * GRID);
  const running = view.phase === "jalan";
  const band = running
    ? { lead: "Cara main", text: "Buka Agenda di aplikasi WAM, tekan Buka game. " + (view.person ? "Baca clue-nya, lalu ketik nama rekanmu." : "Susun fotonya, lalu tebak nama tempatnya."), end: view.person ? "Makin sedikit clue, makin besar poinnya" : "Satu kali jawab per tingkat" }
    : view.phase === "belum"
      ? { lead: "Bersiap", text: "Panitia membuka sesi ini sebentar lagi. Siapkan aplikasi WAM di HP.", end: "Semua anggota ikut main" }
      : { lead: "Terima kasih", text: "Sesi ini sudah ditutup. Poinnya masuk ke Klasemen kelompok." };
  return (
    <TvFrame game={view.title || "Guess the Spot"} stale={stale} band={band}
      clock={running && left !== null && left <= GTS_COUNTDOWN_SEC ? <TimeLeft seconds={left} /> : null}
      tag={running ? { text: "Langsung", live: true } : { text: view.phase === "belum" ? "Belum dibuka" : "Selesai" }}>
      <div className={cx(css.main, css.mainPuzzle)}>
        {view.person ? <ol className={css.worth} aria-label="Nilai tiap clue">
          {CLUE_WORTH.map((worth, i) => <li key={worth} className={css.panel}><span>Clue {i + 1}</span><b>{worth}</b><span>poin</span></li>)}
        </ol> : <div className={css.puzzle} role="img" aria-label={`Papan foto bersama, ${placed} dari 16 keping sudah pas`}>
          {boardAt(placed).map((piece, place) => (
            <i key={place} className={cx(css.piece, piece !== place && css.pieceLoose)}
              style={{ "--col": piece % GRID, "--row": Math.floor(piece / GRID) } as CSSProperties} />
          ))}
        </div>}
        <aside className={css.side}>
          <h1 className={css.titleM}>{view.person ? (view.phase === "selesai" ? "Semua tebakan sudah masuk" : "Kenali rekanmu dari kebiasaannya") : view.phase === "selesai" ? "Semua keping sudah pas" : "Susun fotonya, tebak tempatnya"}</h1>
          <div className={css.panel}>
            <Count label="Sudah ikut main" value={players} of={`dari ${members} orang`} total={members} left="sudah ikut" right={`${view.levelsDone} ${view.person ? "orang ditebak" : "tingkat terjawab"}`} live={running} />
            <hr className={css.rule} />
            <TeamBars label="Ikut main per kelompok" teams={view.teams} />
          </div>
        </aside>
      </div>
    </TvFrame>
  );
}
