"use client";

import { useEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cx } from "@/components/main-wam/ui";
import css from "./unduh.module.css";

/** How long a finger rests on a tile before it starts select mode. */
export const LONG_PRESS_MS = 450;
/** How far the finger may drift (px) before it was a scroll, not a press. */
const DRIFT = 10;

/**
 * A grid tile that can be selected (keputusan 46). Not selecting: a tap opens the photo, a long press (touch or pen) starts select mode with
 * this photo selected. Selecting: a tap, Space or Enter toggles it (Shift extends the selection from the last one), the circle in the corner
 * shows the state with a check (never colour alone) and the tile says `aria-pressed`.
 */
export function SelectTile({ className, label, title, selecting, selected, disabled, onOpen, onToggle, onEnter, children }: {
  className: string;
  /** The tile's spoken name (unchanged by the selection: the state is aria-pressed). */
  label: string;
  title?: string;
  selecting: boolean;
  selected: boolean;
  disabled?: boolean;
  onOpen: () => void;
  onToggle: (shift: boolean) => void;
  /** A long press: start select mode with this photo. */
  onEnter: () => void;
  children: ReactNode;
}) {
  const timer = useRef(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const pointer = useRef("");
  const stop = () => { window.clearTimeout(timer.current); start.current = null; };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function down(event: PointerEvent<HTMLButtonElement>) {
    pointer.current = event.pointerType;
    if (selecting || disabled || event.pointerType === "mouse" || event.button > 0) return;
    fired.current = false;
    start.current = { x: event.clientX, y: event.clientY };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { fired.current = true; start.current = null; try { navigator.vibrate?.(8); } catch { /* no vibration here */ } onEnter(); }, LONG_PRESS_MS);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const from = start.current;
    if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > DRIFT) stop();
  }
  function click(event: MouseEvent<HTMLButtonElement>) {
    // The tap that ends a long press is the press itself: it must not also open or toggle.
    if (fired.current) { fired.current = false; event.preventDefault(); return; }
    if (selecting) onToggle(event.shiftKey); else onOpen();
  }
  return <button type="button" className={cx(className, css.tile)} aria-label={label} title={title} disabled={disabled}
    aria-pressed={selecting ? selected : undefined} data-selecting={selecting ? "true" : undefined} data-selected={selecting && selected ? "true" : undefined}
    onPointerDown={down} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} onClick={click}
    onContextMenu={event => { if (pointer.current === "touch" || pointer.current === "pen") event.preventDefault(); }}>
    {children}
    {selecting && !disabled && <span className={css.check} data-on={selected ? "true" : "false"} aria-hidden>{selected && <Check strokeWidth={3} />}</span>}
  </button>;
}
