import { mainWamPath } from "@/lib/routes";

/*
 * Which game a rundown session holds, so Agenda ("Buka game") and Detail sesi ("Buka game di kereta")
 * agree. The title decides first; when it names no game, the description does, but only by a game's full
 * name: on 5 Jan Guess the Spot and Guess the Person are played on the train (one screen holds both), whose title is "Kereta Yogyakarta ke Malang". Pure.
 */

export type SessionGame = { key: "guess-the-spot" | "night-bingo" | "karaoke" | "wahana" | "vote"; label: string; href: string };

/** The karaoke evening (owner, 29 Dec 2026; "Karaoke Battle" before that, a name a saved description may still hold). "Werkudara Got Talent" alone names no game: the morning sport carries it too. */
export const KARAOKE_NAME = "Werkudara Got Talent: Karaoke Night";

const GAMES: readonly { key: SessionGame["key"]; label: string; title: readonly string[]; description: readonly string[] }[] = [
  { key: "guess-the-spot", label: "Games on Board", title: ["guess the spot", "guess the person"], description: ["guess the spot", "guess the person"] },
  { key: "night-bingo", label: "BNS Bingo Thriller", title: ["bns bingo", "bingo thriller", "bns dose", "night bingo", "batu night spectacular"], description: ["night bingo"] },
  { key: "karaoke", label: KARAOKE_NAME, title: ["karaoke"], description: ["karaoke night", "karaoke battle"] },
  { key: "wahana", label: "Jatim Park Time Bank Race", title: ["time bank race", "time-bank race", "wahana", "jatim park"], description: ["wahana jatim park 1"] },
  { key: "vote", label: "Vote", title: ["vote"], description: [] },
];

export function gameOfSession(session: { title: string; description?: string | null }): SessionGame | null {
  const title = session.title.toLowerCase();
  const description = (session.description ?? "").toLowerCase();
  const found = GAMES.find(game => game.title.some(word => title.includes(word)))
    ?? GAMES.find(game => game.description.some(name => description.includes(name)));
  return found ? { key: found.key, label: found.label, href: mainWamPath.game(found.key) } : null;
}
