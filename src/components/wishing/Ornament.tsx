import type { CSSProperties } from "react";
import css from "./wishing.module.css";

/** A four-point star of light, as on the key visual. Decorative. */
export function Sparkle({ className, style }: { className?: string; style?: CSSProperties }) {
  return <svg className={className} style={style} viewBox="0 0 40 40" aria-hidden focusable="false">
    <path d="M20 0c1.2 11 3.4 16.6 20 20-16.6 3.4-18.8 9-20 20-1.2-11-3.4-16.6-20-20C16.6 16.6 18.8 11 20 0z" fill="currentColor" />
  </svg>;
}

/** Werkudara's winged horse (public/werkudara-mark.png used as a mask), in white with a warm glow (11 Dec 2026; gold before). */
export function GoldMark({ className }: { className?: string }) {
  return <span className={`${css.mark} ${className ?? ""}`} role="img" aria-label="Werkudara Group" />;
}

/** A thin gold rule with a star in the middle, under a title. Decorative. */
export function GoldRule({ className }: { className?: string }) {
  return <span className={`${css.rule} ${className ?? ""}`} aria-hidden><span /><Sparkle className={css.ruleStar} /><span /></span>;
}

/** Positions for the night sky: the same every time, so the server and the browser draw it alike. */
const STARS = Array.from({ length: 26 }, (_, index) => {
  // Rounded to two places: the server and the browser can differ in the last digits of sin().
  const pick = (salt: number) => Math.round((((Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453) % 1 + 1) % 1) * 100) / 100;
  return { left: Math.round(pick(1) * 100), top: Math.round(pick(2) * 100), size: Math.round((0.5 + pick(3) * 1.4) * 10) / 10, delay: Math.round(pick(4) * 60) / 10, long: Math.round((3 + pick(5) * 4) * 10) / 10 };
});

/**
 * The background of the key visual: deep wine, a warm glow, strands of light falling from the top, a few blurred lights and
 * stars that twinkle. CSS only (no canvas), light enough for a TV's browser; still for anyone who asks for less motion.
 */
export function NightSky() {
  return <div className={css.sky} aria-hidden>
    <span className={css.strands} />
    <span className={`${css.bokeh} ${css.bokehA}`} /><span className={`${css.bokeh} ${css.bokehB}`} /><span className={`${css.bokeh} ${css.bokehC}`} />
    {STARS.map((star, index) => <Sparkle key={index} className={css.star}
      style={{ left: `${star.left}%`, top: `${star.top}%`, ["--s" as string]: String(star.size), animationDelay: `${star.delay}s`, animationDuration: `${star.long}s` }} />)}
    <span className={css.glowLine} />
  </div>;
}
