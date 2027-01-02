"use client";

import { useRef, type CSSProperties } from "react";
import { Minus, Plus } from "lucide-react";
import { KARAOKE_SCORE_MAX as MAX, KARAOKE_SCORE_MIN as MIN } from "@/lib/main-wam/karaoke";
import { useGameWords } from "../useGameWords";
import css from "./score-slider.module.css";

/** Where the slider waits until it is touched; it is not a score yet. */
const START = 50;
const clamp = (value: number) => Math.min(MAX, Math.max(MIN, value));

/**
 * One score, 1 to 100: slide it, or step it by one with minus and plus. The number rides above the thumb, so the
 * finger never covers it. `value` stays undefined until the person gives a score, so an untouched slider is not sent.
 */
export function ScoreSlider({ label, value, onChange }: { label: string; value: number | undefined; onChange: (value: number | undefined) => void }) {
  const { t } = useGameWords("karaoke");
  const before = useRef(value);
  const shown = value ?? START;
  const empty = value === undefined;

  function pick(next: number) {
    // A small tick at every ten, on phones that can.
    if (value !== undefined && Math.floor(next / 10) !== Math.floor(value / 10)) navigator.vibrate?.(8);
    onChange(next);
  }

  return (
    <div className={css.slider} data-empty={empty} style={{ "--at": (shown - MIN) / (MAX - MIN) } as CSSProperties}>
      <button type="button" className={css.step} aria-label={t("karaoke.slider.less", { label })} disabled={shown <= MIN} onClick={() => pick(empty ? START : clamp(shown - 1))}><Minus size={18} aria-hidden /></button>
      <div className={css.track}>
        <output className={css.number} aria-hidden>{empty ? t("karaoke.slider.slide") : value}</output>
        <input
          type="range" min={MIN} max={MAX} step={1} value={shown} className={css.range}
          aria-label={label} aria-valuetext={empty ? t("karaoke.slider.empty") : t("karaoke.slider.value", { n: value, max: MAX })}
          onPointerDown={() => { before.current = value; }}
          // The finger turned out to scroll the page: the score goes back to what it was.
          onPointerCancel={() => onChange(before.current)}
          onChange={event => pick(Number(event.currentTarget.value))}
          // A tap right on the waiting thumb changes nothing by itself, but it is a choice.
          onClick={() => { if (empty) onChange(START); }}
        />
        <span className={css.ends} aria-hidden><span>{MIN}</span><span>{MAX}</span></span>
      </div>
      <button type="button" className={css.step} aria-label={t("karaoke.slider.more", { label })} disabled={shown >= MAX} onClick={() => pick(empty ? START : clamp(shown + 1))}><Plus size={18} aria-hidden /></button>
    </div>
  );
}
