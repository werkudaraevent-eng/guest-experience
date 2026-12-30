"use client";

import { useEffect, useState } from "react";
import { cx } from "@/components/main-wam/ui";
import { countdownText, wibClock } from "@/lib/main-wam/layar";
import mood from "./mood.module.css";

export type SessionPhase = "belum" | "jalan" | "selesai";
type Hours = { startsAt: string; endsAt: string };

export const sessionPhase = (hours: Hours, now: number): SessionPhase =>
  now < Date.parse(hours.startsAt) ? "belum" : now < Date.parse(hours.endsAt) ? "jalan" : "selesai";

/** The clock of a session's game, second by second; null until the phone has drawn once, or without hours. */
export function useSessionClock(hours: Hours | null): { phase: SessionPhase; left: number } | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!hours) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0), every = window.setInterval(tick, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(every); };
  }, [hours]);
  if (!hours || now === null) return null;
  return { phase: sessionPhase(hours, now), left: Math.max(0, Math.ceil((Date.parse(hours.endsAt) - now) / 1000)) };
}

/** The countdown runs only while the session does. Before it: when it starts. After it: that time is up. */
export function SessionTime({ hours, clock }: { hours: Hours; clock: { phase: SessionPhase; left: number } | null }) {
  const phase = clock?.phase, words = phase === "selesai";
  return (
    <p className={mood.clock}>
      <span>{phase === "belum" ? "Mulai pukul" : phase === "selesai" ? `Selesai pukul ${wibClock(hours.endsAt)}` : `Sisa waktu sampai ${wibClock(hours.endsAt)}`}</span>
      <b className={cx(words && mood.words, phase === "jalan" && clock!.left <= 300 && mood.last)} role="timer">
        {phase === "belum" ? wibClock(hours.startsAt) : phase === "selesai" ? "Waktu habis" : clock ? countdownText(clock.left) : "\u00a0"}
      </b>
    </p>
  );
}
