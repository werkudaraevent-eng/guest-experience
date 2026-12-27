"use client";

import type { CSSProperties, ReactNode } from "react";
import { cx, TeamImage } from "@/components/main-wam/ui";
import { teamPicture } from "@/lib/main-wam/kelompok-gambar";
import { countdownText } from "@/lib/main-wam/layar";
import css from "./tv.module.css";

/*
 * Layar TV: the frame every game's screen shares (first drawn for Vote, 24 Des 2026). A 16:9 stage that always fits,
 * drawn for 1920 x 1080 in stage pixels (--px): wordmark, game and clock on top, the game's own body, and the band
 * at the bottom that tells the room what to do. Colours: the KV night tokens, with a kelompok's colour only on its badge.
 */

const WORDMARK = "/wam/kv/wordmark-shaping-tomorrow.webp";

export const teamStyle = (group: number | null | undefined) => (group ? ({ "--vt-team": `var(--mw-group-${Math.min(6, Math.max(1, group))})` } as CSSProperties) : undefined);

/** A kelompok's face on the TV: its photo, or its standard picture until it has one; anything else its number. */
export function Badge({ group, fallback, size }: { group: number | null | undefined; fallback?: ReactNode; size?: "xl" | "l" | "s" }) {
  return (
    <span className={cx(css.badge, !!group && css.badgeTeam, size === "xl" && css.badgeXl, size === "l" && css.badgeL, size === "s" && css.badgeS)} style={teamStyle(group)} aria-hidden="true">
      {group ? !teamPicture(group) && group : fallback}
      {!!group && <TeamImage number={group} />}
    </span>
  );
}

export type TvTag = { text: string; live?: boolean };

export function Clock({ label, value, hot }: { label: string; value: string; hot?: boolean }) {
  return <span className={cx(css.clock, hot && css.clockHot)}>{label} <b>{value}</b></span>;
}
export const TimeLeft = ({ seconds }: { seconds: number | null }) =>
  (seconds === null ? null : <Clock label="Sisa waktu" value={countdownText(seconds)} hot={seconds <= 60} />);

export function TvFrame({ game, sub, clock, tag, band, stale, children }: {
  game: string;
  sub?: string;
  clock?: ReactNode;
  /** Left out on a screen with nothing to say there; "Menyambung lagi" still shows. */
  tag?: TvTag;
  /** The bottom band: a word, what to do, and a note at the end. */
  band: { lead: string; text: string; end?: string };
  stale?: boolean;
  children: ReactNode;
}) {
  return (
    <main className={css.viewport}>
      <div className={css.stage}>
        <div className={css.frame}>
          <header className={css.top}>
            <div className={css.brand}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={css.wordmark} src={WORDMARK} width={1200} height={373} alt="Werkudara Annual Meeting 2026, Shaping Tomorrow" />
              <span className={css.brandSep} aria-hidden="true" />
              <div className={css.brandText}>
                <b>{game}</b>
                {sub && <span>{sub}</span>}
              </div>
            </div>
            <div className={css.status}>
              {clock}
              {(tag || stale) && (
                <span className={cx(css.tag, (!tag?.live || stale) && css.tagQuiet)} role={stale ? "status" : undefined}>
                  {tag?.live && !stale && <i className={css.dot} aria-hidden="true" />}
                  {stale ? "Menyambung lagi" : tag?.text}
                </span>
              )}
            </div>
          </header>
          {children}
          <footer className={css.ticker}>
            <span className={css.tickLead}>{band.lead}</span>
            <span className={css.tickMotif} aria-hidden="true" />
            <span className={css.tickText}>{band.text}</span>
            {band.end && <span className={css.tickEnd}>{band.end}</span>}
          </footer>
        </div>
      </div>
    </main>
  );
}

/** The big count with its meter. */
export function Count({ label, value, of, total, left, right, live }: { label: string; value: number; of: string; total: number; left: string; right?: string; live?: boolean }) {
  const share = total ? Math.min(1, value / total) : 0;
  return (
    <div className={css.turnout} aria-live={live ? "polite" : undefined}>
      <p className={css.panelLabel}>{label}</p>
      <p className={css.bigRow}>
        <b key={value} className={css.big}>{value}</b>
        <span className={css.bigOf}>{of}</span>
      </p>
      <div className={css.meter} role="img" aria-label={`${Math.round(share * 100)} persen`}>
        <i style={{ transform: `scaleX(${share})` }} />
      </div>
      <p className={css.meterRow}><span><b>{Math.round(share * 100)}%</b> {left}</span>{right && <span>{right}</span>}</p>
    </div>
  );
}

export function TeamBars({ label, teams }: { label: string; teams: { number: number; name: string; done: number; total: number }[] }) {
  return (
    <div>
      <p className={css.panelLabel}>{label}</p>
      <ul className={css.teams}>
        {teams.map(team => (
          <li key={team.number} className={css.team}>
            <p className={css.teamTop}><b>{team.name}</b><span>{team.done}/{team.total}</span></p>
            <span className={css.teamBar} aria-hidden="true"><i style={{ transform: `scaleX(${team.total ? Math.min(1, team.done / team.total) : 0})` }} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
