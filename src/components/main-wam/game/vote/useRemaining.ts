"use client";

import { useEffect, useState } from "react";

/** Seconds until `closesAt`, ticking; null without a closing time, and on the server's own drawing (a clock there would not match the phone's). */
export function useRemaining(closesAt: string | null): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!closesAt) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [closesAt]);
  return closesAt && now !== null ? Math.max(0, Math.ceil((Date.parse(closesAt) - now) / 1_000)) : null;
}

export const clockText = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
