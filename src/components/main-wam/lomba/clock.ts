"use client";

import { useEffect, useState } from "react";

/** The moment on this device, again every `every` ms while `active`; null until it runs here (the server's page has no clock of its own). */
export function useTick(active: boolean, every = 250): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, every);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [active, every]);
  return active ? now : null;
}

/** Keeps the screen on while `active`, where the phone allows it. */
export function useScreenOn(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    type Lock = { release(): Promise<void> };
    const api = (navigator as unknown as { wakeLock?: { request(type: "screen"): Promise<Lock> } }).wakeLock;
    if (!api) return;
    let lock: Lock | null = null, over = false;
    const ask = () => {
      if (document.visibilityState !== "visible") return;
      api.request("screen").then(got => { if (over) void got.release().catch(() => undefined); else lock = got; }).catch(() => undefined);
    };
    ask();
    // The phone lets go of it whenever the app goes to the back.
    document.addEventListener("visibilitychange", ask);
    return () => { over = true; document.removeEventListener("visibilitychange", ask); void lock?.release().catch(() => undefined); };
  }, [active]);
}
