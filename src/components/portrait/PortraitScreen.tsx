"use client";

import { Maximize, RotateCw } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import css from "./portrait.module.css";

const onFullscreen = (notify: () => void) => { document.addEventListener("fullscreenchange", notify); return () => document.removeEventListener("fullscreenchange", notify); };
const enterFull = () => { if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined); };

/**
 * One of our screens in a frame turned a quarter (11 Dec 2026): inside the frame the page sees an upright screen, so it lays
 * itself out for one. Our own small button in the corner fills the screen (F too); the pointer hides when still; the screen
 * is asked to stay awake. The turn changes with the button next to it, for a TV turned the other way.
 */
export function PortraitScreen({ src, turn }: { src: string; turn: 90 | 270 }) {
  const full = useSyncExternalStore(onFullscreen, () => !!document.fullscreenElement, () => true);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== "f" && event.key !== "F") return;
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
      else enterFull();
    };
    window.addEventListener("keydown", key);
    let idle = 0;
    const moved = () => { delete document.documentElement.dataset.still; window.clearTimeout(idle); idle = window.setTimeout(() => { document.documentElement.dataset.still = ""; }, 3000); };
    window.addEventListener("pointermove", moved);
    moved();
    let lock: { release: () => Promise<void> } | null = null;
    const awake = () => {
      const wake = (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      if (document.visibilityState === "visible") void wake?.request("screen").then(held => { lock = held; }).catch(() => undefined);
    };
    awake();
    document.addEventListener("visibilitychange", awake);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointermove", moved);
      document.removeEventListener("visibilitychange", awake);
      window.clearTimeout(idle);
      void lock?.release().catch(() => undefined);
    };
  }, []);
  const other = `/portrait?src=${encodeURIComponent(src)}${turn === 90 ? "&rotate=270" : ""}`;
  return <main className={css.stage}>
    <iframe className={css.frame} data-turn={turn} src={src} title="Layar tegak" allow="screen-wake-lock" />
    {!full && <div className={css.controls}>
      <a className={css.button} href={other} aria-label="Putar ke arah sebaliknya" title="Putar ke arah sebaliknya"><RotateCw size={18} aria-hidden /></a>
      <button type="button" className={css.button} onClick={enterFull} aria-label="Layar penuh" title="Layar penuh (F)"><Maximize size={18} aria-hidden /></button>
    </div>}
  </main>;
}
