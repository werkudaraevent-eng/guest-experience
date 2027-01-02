"use client";

import { useEffect, useState } from "react";
import { Tv } from "lucide-react";
import { ShellActions } from "@/components/main-wam/shell";
import { IconButton } from "@/components/main-wam/ui";
import { useGameWords } from "@/components/main-wam/game/useGameWords";
import type { LayarGame } from "@/lib/main-wam/layar";
import { mainWamApi, mainWamPath } from "@/lib/routes";

/** How often an open game screen asks whether its Lihat live is on (and at once when the app comes back to the front). */
const ASK_MS = 60_000;

/** Lihat live, an icon without words at the end of a game's top bar: an extra, so it takes no room in the game itself (permintaan pemilik 26 Des 2026). */
export function LiveLink({ game }: { game: LayarGame }) {
  const label = useGameWords(game).t("karaoke.live.label");
  return <ShellActions><IconButton icon={<Tv />} label={label} title={label} href={mainWamPath.gameLive(game)} /></ShellActions>;
}

/** The participants' icon: only while the panitia has this game's Lihat live on. A failed read keeps the icon as it is. */
export function ParticipantLiveLink({ game, initial }: { game: LayarGame; initial: boolean }) {
  const [on, setOn] = useState(initial);
  useEffect(() => {
    let stopped = false;
    const read = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch(mainWamApi.liveGames, { credentials: "same-origin", cache: "no-store" });
        const body = await response.json() as { ok?: boolean; data?: { games: LayarGame[] } };
        if (!stopped && response.ok && body.ok && body.data) setOn(body.data.games.includes(game));
      } catch { /* no connection: asked again later */ }
    };
    const timer = window.setInterval(read, ASK_MS);
    document.addEventListener("visibilitychange", read);
    return () => { stopped = true; window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [game]);
  return on ? <LiveLink game={game} /> : null;
}
