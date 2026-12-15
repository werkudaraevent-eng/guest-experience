"use client";

import { useEffect, useState } from "react";
import { timerClock, timerParts, timerUnits, timerWhen, timerWords, type TvTimerPin } from "@/lib/pra-wam/tv-timer";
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

/** A countdown played in the loop: what it counts to, when, and the time left in big numbers. */
export function TimerSlide({ title, note, at, now }: { title: string; note: string; at: string; now: number }) {
  const parts = timerParts(at, useSecondHand(now));
  const when = timerWhen(at);
  return <section className={`${css.slide} ${css.timerSlide}`} aria-label={`Hitung mundur: ${title}`}>
    <p className={css.timerKicker}>Hitung mundur</p>
    <h1 className={css.timerTitle}>{title}</h1>
    {when && <p className={css.timerWhen}>{when}</p>}
    {parts.done
      ? <p className={css.timerDone} role="status">Waktunya</p>
      : <ul className={css.timerUnits} aria-label={timerWords(parts)}>
        {timerUnits(parts).map(unit => <li key={unit.unit} className={css.timerUnit}><strong>{unit.value}</strong><span>{unit.unit}</span></li>)}
      </ul>}
    {note && <p className={css.timerNote}>{note}</p>}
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
