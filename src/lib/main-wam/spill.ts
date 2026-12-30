import { wibDate } from "./rundown";
import type { MwGuide, MwSession, SpillSettings, SpillText } from "./types";

/*
 * Saklar spill Gelar Karya (docs/main-wam/KONTRAK.md, "Spill Gelar Karya"): until the panitia tells everyone about it,
 * the app shows a short text in place of the sessions that would give it away. Closed = mw_settings.module_config.spill
 * holds those texts by session id; open = the key is not there. The rows of mw_sessions and mw_guides are never changed,
 * and Admin's Rundown and the panitia's Rundown live always show the full text. Pure: tested without a server.
 */

/** The session's names: its first one, "… Workshop" (28 Des 2026) and "… Lab" (29 Des 2026). */
const NAME = /gelar karya|workshop|\blab\b/i;
/** Whether a session or a vote is the Workshop, by its title; the time to prepare for it ("Persiapan …") is not. */
export const isWorkshop = (title: string): boolean => NAME.test(title) && !/persiapan|siapkan/i.test(title);
/** What participants read while it is closed, by the session's title. A null title keeps the session's own. */
const TEASERS: readonly { title: RegExp; shown: { title: string | null; description: string } }[] = [
  { title: NAME, shown: { title: "Sesi Kelompok", description: "Kegiatan bersama kelompok. Detailnya menyusul." } },
  { title: /^waktu bebas/i, shown: { title: null, description: "Bebas bermain di theme park Klub Bunga." } },
];

type Told = Pick<MwSession, "id" | "title" | "description" | "startsAt">;

/** The sessions to keep short, with what is shown instead: Gelar Karya and the free time on its day. Empty when there is no Gelar Karya. */
export function spillTexts(sessions: readonly Told[]): Record<string, SpillText> {
  const days = new Set(sessions.filter(session => NAME.test(session.title)).map(session => wibDate(session.startsAt)));
  const texts: Record<string, SpillText> = {};
  for (const session of sessions) {
    if (!days.has(wibDate(session.startsAt))) continue;
    const teaser = TEASERS.find(item => item.title.test(session.title.trim()));
    if (teaser) texts[session.id] = { title: teaser.shown.title ?? session.title, description: teaser.shown.description };
  }
  return texts;
}

/** A session as the app shows it: the short text while the spill is closed. */
export function spillSession<T extends Pick<MwSession, "id" | "title" | "description">>(session: T, spill: SpillSettings | undefined): T {
  const text = spill?.texts[session.id];
  return text ? { ...session, title: text.title, description: text.description } : session;
}

/** A guide as the app shows it: without the paragraphs that name Gelar Karya while the spill is closed. */
export function spillGuide<T extends Pick<MwGuide, "body">>(guide: T, spill: SpillSettings | undefined): T {
  if (!spill || !NAME.test(guide.body)) return guide;
  return { ...guide, body: guide.body.split(/\n{2,}/).filter(paragraph => !NAME.test(paragraph)).join("\n\n") };
}

/** Whether a Vote stays out of sight: only one that is still waiting, so an opened vote always reaches its jury. */
export const spillHidesVote = (vote: { title: string; status: string }, spill: SpillSettings | undefined): boolean =>
  !!spill && vote.status === "menunggu" && NAME.test(vote.title);
