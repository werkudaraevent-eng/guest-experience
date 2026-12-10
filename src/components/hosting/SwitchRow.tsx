"use client";

import { useId, type ReactNode } from "react";
import { Check } from "lucide-react";
import css from "./hosting.module.css";

/**
 * An on/off setting as a phone settings row (10 Dec 2026, the owner's ask): the whole row is the
 * switch, its label and one line of help on the left, the switch on the right. On is said three ways,
 * never by colour alone: the knob moves right, the track fills with the action colour, a check shows.
 */
export function SwitchRow({ label, hint, checked, onChange }: { label: string; hint?: ReactNode; checked: boolean; onChange(next: boolean): void }) {
  const id = useId();
  return <button type="button" role="switch" aria-checked={checked} aria-labelledby={`${id}-label`} aria-describedby={hint ? `${id}-hint` : undefined}
    className={css.switchRow} onClick={() => onChange(!checked)}>
    <span className={css.switchText}>
      <span id={`${id}-label`} className={css.switchLabel}>{label}</span>
      {hint && <span id={`${id}-hint`} className={css.switchHint}>{hint}</span>}
    </span>
    <span className={css.switchTrack} data-on={checked || undefined} aria-hidden><span className={css.switchKnob}>{checked && <Check size={14} strokeWidth={3} />}</span></span>
  </button>;
}
