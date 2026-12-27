import "server-only";
import { after } from "next/server";
import type { LayarGame } from "@/lib/main-wam/layar";
import { mainWamPath } from "@/lib/routes";
import { trySendMainWamNote } from "./notes";

/*
 * "Guess the Spot sudah dibuka" (owner, 26 Dec 2026): when the panitia open one of the Guess games or a Vote,
 * everyone Main WAM is on for gets it in the bell and on the phone, once per opening; a tap opens the game.
 * The kind is Kuis live's (shown as "Game"): a call to join now, so it wakes a sleeping phone.
 */
type GameOpened = {
  game: LayarGame;
  /** The session that opened: news about the same one replaces the earlier on a phone. */
  id: string;
  title: string;
  body: string;
  /** How long the game stays open: a phone without signal still gets the news within that time. */
  minutes?: number;
  /** Only these people get it (a vote left to a jury); everyone without it. */
  only?: { ids: string[]; label: string };
};

/** Sent after the reply: the panitia's Buka never waits for everyone's phones, and never fails because of them. */
export async function noteGameOpened({ game, id, title, body, minutes, only }: GameOpened): Promise<void> {
  const send = () => trySendMainWamNote({
    kind: "kuis", title: `${title} sudah dibuka`, body, to: only ? { people: only.ids, label: only.label } : { audience: { type: "semua" } },
    link: mainWamPath.game(game), by: null, tag: `game-${id}`, ...(minutes ? { pushTtl: minutes * 60 } : {}),
  });
  try { after(send); } catch { await send(); }
}
