"use client";

import { useEffect, useState } from "react";
import css from "./season.module.css";

type Flake = { left: number; size: number; duration: number; delay: number; drift: number; opacity: number };
// 14 Des 2026: lighter (it was heavy on phones): a shorter, thinner first fall, then a handful of flakes.
const BURST_MS = 5000;
/** Pengaturan → Tampilan → Salju turun: this device's choice ("mati" turns it off). */
export const SNOW_KEY = "wam-salju";
export const SNOW_EVENT = "wam-salju";

/** Whether this device turned the snow off; on when storage cannot be read. */
export function snowOff(): boolean {
  try { return localStorage.getItem(SNOW_KEY) === "mati"; } catch { return false; }
}

/** Deterministic flakes (no Math.random in render): spread across the width, small to medium. */
const flakes = (count: number, slow: number): Flake[] => Array.from({ length: count }, (_, i) => {
  const n = (i * 37 + 11) % 100;
  return { left: (i * 2.83 * (36 / count) + n * 0.37) % 100, size: 3 + (n % 5), duration: slow + (n % 5) * (slow / 6), delay: (i % 12) * (slow / 16), drift: ((n % 7) - 3) * 9, opacity: 0.5 + (n % 4) * 0.12 };
});
const BURST = flakes(16, 6);
const LIGHT = flakes(7, 16);

/**
 * Theme Natal (3 Des 2026): snow falls when the app opens, a short heavier fall, then keeps falling
 * lightly and slowly, so the app feels cold without getting in the way; it never catches a tap.
 * It falls with "reduce motion" too (asked for on 3 Des 2026); in the app each person can turn it
 * off in Pengaturan → Tampilan → Salju turun, and WAM 2026's own "Kurangi gerak" stops it there
 * (season.module.css). `tv`: the office board, which nobody operates.
 */
export function Snowfall({ tv = false, apples = false }: { tv?: boolean; /** A few small apples among the flakes: a nod to Batu, the apple town where WAM is held. */ apples?: boolean }) {
  const [phase, setPhase] = useState<"off" | "burst" | "light">("off");
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const read = () => setHidden(!tv && snowOff());
    read();
    window.addEventListener(SNOW_EVENT, read);
    const start = window.setTimeout(() => setPhase("burst"), 0);
    const calm = window.setTimeout(() => setPhase("light"), BURST_MS);
    return () => { window.removeEventListener(SNOW_EVENT, read); window.clearTimeout(start); window.clearTimeout(calm); };
  }, [tv]);
  if (phase === "off" || hidden) return null;
  return <div className={`${css.snow} ${phase === "light" ? css.snowLight : ""}`} aria-hidden>
    {(phase === "burst" ? BURST : LIGHT).map((flake, index) => <i key={`${phase}-${index}`} className={apples && index % 6 === 3 ? css.apple : undefined} style={{
      left: `${flake.left}%`, width: flake.size, height: flake.size, opacity: flake.opacity,
      animationDuration: `${flake.duration}s`, animationDelay: `${flake.delay}s`, ["--drift" as string]: `${flake.drift}px`,
    }} />)}
  </div>;
}
