"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { LockGame } from "@/lib/main-wam/kunci";
import { mainWamApi } from "@/lib/routes";

/** A waiting phone asks more often than one that is playing: the server refuses a locked game by itself. */
const WAITING_MS = 20_000, PLAYING_MS = 60_000;
/** Phones waiting for the same moment do not all ask in the same second. */
const SPREAD_MS = 4_000;
const LONGEST_TIMER_MS = 24 * 3_600_000;

/** Swaps the guide for the game, or back, when the panitia opens or locks it and when its session starts. */
export function LockWatch({ game, guide, opensAt = null }: { game: LockGame; guide: boolean; opensAt?: string | null }) {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    const ask = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch(mainWamApi.gameLocks, { credentials: "same-origin", cache: "no-store" });
        const body = await response.json() as { ok?: boolean; data?: { locked: LockGame[] } };
        if (!stopped && response.ok && body.ok && body.data && body.data.locked.includes(game) !== guide) router.refresh();
      } catch { /* no connection: asked again later */ }
    };
    const every = window.setInterval(ask, guide ? WAITING_MS : PLAYING_MS);
    const wait = opensAt ? Date.parse(opensAt) - Date.now() : -1;
    const start = wait > 0 && wait < LONGEST_TIMER_MS ? window.setTimeout(ask, wait + 500 + Math.random() * SPREAD_MS) : undefined;
    document.addEventListener("visibilitychange", ask);
    return () => { stopped = true; window.clearInterval(every); window.clearTimeout(start); document.removeEventListener("visibilitychange", ask); };
  }, [game, guide, opensAt, router]);
  return null;
}
