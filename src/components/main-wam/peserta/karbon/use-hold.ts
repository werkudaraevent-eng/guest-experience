import { useEffect, useRef, type MouseEvent } from "react";

const WAIT = 450;
const EVERY = 90;

/**
 * A button that acts once on a tap and keeps acting while it is held (laptop hours go up to 72: too many taps). `act` returns
 * whether there is more to do. Spread the result on the button; a keyboard press is a tap.
 */
export function useHold(act: () => boolean) {
  const latest = useRef(act);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  useEffect(() => { latest.current = act; });
  const stop = () => clearTimeout(timer.current);
  useEffect(() => () => clearTimeout(timer.current), []);
  const repeat = () => { held.current = true; if (latest.current()) timer.current = setTimeout(repeat, EVERY); };
  return {
    onPointerDown: () => { stop(); held.current = false; timer.current = setTimeout(repeat, WAIT); },
    onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop,
    // The click that ends a hold is not one more tap; a keyboard click (detail 0) always counts.
    onClick: (event: MouseEvent) => { stop(); if (held.current && event.detail > 0) { held.current = false; return; } latest.current(); },
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
  };
}
