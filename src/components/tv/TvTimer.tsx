"use client";

import { useEffect, useState } from "react";
import { timerClock, timerParts, timerShare, timerUnits, timerWhen, timerWords, type TvTimerPin, type TvTimerStyle } from "@/lib/pra-wam/tv-timer";
import css from "./tv.module.css";

/*
 * Hitung mundur (15 Des 2026): a countdown on the board. The board's own clock moves every ten
 * seconds, which is too slow for seconds, so this keeps a second hand of its own: it starts from the
 * board's clock (the server's time, corrected) and adds a second every second; each time the board's
 * clock moves it takes over again, so the two never drift apart.
 */
function useSecondHand(now: number): number {
  const [hand, setHand] = useState({ seen: now, at: now });
  if (hand.seen !== now) setHand({ seen: now, at: now });
  useEffect(() => {
    const timer = window.setInterval(() => setHand(previous => ({ ...previous, at: previous.at + 1000 })), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return hand.at;
}

/**
 * Jam pasir (15 Des 2026): the sand still above is the share of the time left, the sand below what
 * has run. Drawn in the board's own colours; no animation beyond the second hand moving the sand.
 */
function Hourglass({ share }: { share: number }) {
  const top = 12 + (1 - share) * 60, below = 148 - (1 - share) * 60;
  return <svg className={css.timerGlass} viewBox="0 0 100 160" aria-hidden="true">
    <defs>
      <clipPath id="tv-glass-top"><path d="M14 10 H86 C86 44 58 62 52 80 H48 C42 62 14 44 14 10 Z" /></clipPath>
      <clipPath id="tv-glass-bottom"><path d="M48 80 H52 C58 98 86 116 86 150 H14 C14 116 42 98 48 80 Z" /></clipPath>
    </defs>
    <rect clipPath="url(#tv-glass-top)" x="0" y={top} width="100" height={80 - top} className={css.timerSand} />
    <rect clipPath="url(#tv-glass-bottom)" x="0" y={below} width="100" height={150 - below} className={css.timerSand} />
    {share > 0 && share < 1 && <line x1="50" y1="80" x2="50" y2={below} className={css.timerStream} />}
    <path d="M14 10 H86 C86 44 58 62 52 80 C58 98 86 116 86 150 H14 C14 116 42 98 48 80 C42 62 14 44 14 10 Z" className={css.timerGlassLine} />
    <path d="M8 6 H92 M8 154 H92" className={css.timerGlassCap} />
  </svg>;
}

/** The piece of a circle from twelve o'clock, clockwise, for `share` of a full turn. */
function wedge(share: number): string {
  const turn = share * 2 * Math.PI, x = 100 + 84 * Math.sin(turn), y = 100 - 84 * Math.cos(turn);
  return `M100 100 L100 16 A84 84 0 ${share > .5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
}
/** Jam analog: a dial whose coloured part is the time left, shrinking back to twelve as it runs. */
function Dial({ share }: { share: number }) {
  const turn = share * 2 * Math.PI;
  return <svg className={css.timerDial} viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="94" className={css.timerFace} />
    {share >= 1 ? <circle cx="100" cy="100" r="84" className={css.timerLeft} /> : share > 0 && <path d={wedge(share)} className={css.timerLeft} />}
    {Array.from({ length: 12 }, (_, hour) => {
      const angle = hour * Math.PI / 6, long = hour % 3 === 0;
      return <line key={hour} x1={100 + 86 * Math.sin(angle)} y1={100 - 86 * Math.cos(angle)} x2={100 + (long ? 74 : 79) * Math.sin(angle)} y2={100 - (long ? 74 : 79) * Math.cos(angle)} className={long ? css.timerTickLong : css.timerTick} />;
    })}
    <line x1="100" y1="100" x2={100 + 80 * Math.sin(turn)} y2={100 - 80 * Math.cos(turn)} className={css.timerHand} />
    <circle cx="100" cy="100" r="5" className={css.timerPivot} />
  </svg>;
}

/**
 * A countdown played in the loop: what it counts to, when, and the time left. As big digits (digital),
 * beside an hourglass (jam pasir), or under a dial (analog); over a picture of its own when it has one.
 */
export function TimerSlide({ title, note, at, now, style = "digital", bg, from }: { title: string; note: string; at: string; now: number; style?: TvTimerStyle; bg?: string; from?: string }) {
  const hand = useSecondHand(now);
  const parts = timerParts(at, hand);
  const share = timerShare(at, hand, from);
  const when = timerWhen(at);
  const words = <>
    <p className={css.timerKicker}>Hitung mundur</p>
    <h1 className={css.timerTitle}>{title}</h1>
    {when && <p className={css.timerWhen}>{when}</p>}
  </>;
  const left = parts.done
    ? <p className={css.timerDone} role="status">Waktunya</p>
    : style === "digital"
      ? <ul className={css.timerUnits} aria-label={timerWords(parts)}>
        {timerUnits(parts).map(unit => <li key={unit.unit} className={css.timerUnit}><strong>{unit.value}</strong><span>{unit.unit}</span></li>)}
      </ul>
      : <p className={css.timerClock} aria-label={timerWords(parts)}>{timerClock(parts)}</p>;
  return <section className={`${css.slide} ${css.timerSlide}`} data-style={style} data-bg={bg ? "" : undefined} aria-label={`Hitung mundur: ${title}`}>
    {/* The board's own pictures come through this site already sized; next/image would fetch them again. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {bg && <><img className={css.timerBg} src={bg} alt="" /><span className={css.timerScrim} aria-hidden="true" /></>}
    {style === "digital"
      ? <div className={css.timerBody}>{words}{left}{note && <p className={css.timerNote}>{note}</p>}</div>
      : <div className={css.timerBody} data-pair="">
        {style === "jam_pasir" ? <Hourglass share={parts.done ? 0 : share} /> : <Dial share={parts.done ? 0 : share} />}
        <div className={css.timerSide}>{words}{left}{note && <p className={css.timerNote}>{note}</p>}</div>
      </div>}
  </section>;
}

/**
 * The countdowns kept in a corner, over whatever plays and outside the loop: one small box each,
 * with the name of what it counts to and the time left. `qr` is the corner the QR code has, when it
 * shows, so a box that shares it stands beside the code instead of on it.
 */
export function TimerPins({ timers, now, qr }: { timers: readonly TvTimerPin[]; now: number; qr?: string }) {
  const at = useSecondHand(now);
  const corners = (["kiri-bawah", "kanan-bawah"] as const).filter(corner => timers.some(timer => timer.corner === corner));
  return <>
    {corners.map(corner => <div key={corner} className={css.pins} data-corner={corner} data-qr={qr === corner || undefined}>
      {timers.filter(timer => timer.corner === corner).map(timer => {
        const parts = timerParts(timer.at, at);
        return <aside key={timer.id} className={css.pin} data-done={parts.done || undefined} aria-label={`Hitung mundur: ${timer.title}`}>
          <p className={css.pinTitle}>{timer.title}</p>
          <p className={css.pinTime}>{timerClock(parts)}</p>
        </aside>;
      })}
    </div>)}
  </>;
}
