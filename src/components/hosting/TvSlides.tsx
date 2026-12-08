"use client";

import { WelcomeSlide } from "@/components/tv/TvTemplates";
import { sayTimes, tvOf, type TvSetting, type Visit } from "@/lib/hosting/visit";
import css from "./tv.module.css";

/** Which screen of the visit: the welcome while the guests are in, the thanks after they leave. */
export type TvScreen = "sambutan" | "terima-kasih";
export const TV_SCREEN_WORD: Record<TvScreen, string> = { sambutan: "Sambutan", "terima-kasih": "Terima kasih" };

/**
 * The thank-you screen: the welcome sign's own blue, the mark, "Terima kasih" large, the name and
 * one line. New for the signage (8 Dec 2026): Admin TV has only a typed text for this so far.
 */
export function ThankYouSlide({ name, line }: { name: string; line: string }) {
  return <section className={css.thanks} aria-label={`Terima kasih untuk ${name}`}>
    <span className={css.mark} aria-hidden />
    <h1>Terima kasih</h1>
    <p className={css.thanksName}>{name}</p>
    <p className={css.thanksLine}>{line}</p>
  </section>;
}

/** One TV screen of a visit in a 16:9 box, drawn by the board's own slide so it is the same as on the TV. */
export function TvSlideFrame({ visit, screen, tv = tvOf(visit) }: { visit: Visit; screen: TvScreen; tv?: TvSetting }) {
  const welcome = { id: visit.id, name: tv.name, greeting: "Selamat datang di Werkudara", note: tv.note, hours: sayTimes(visit.time, visit.endTime), place: visit.place, image: "" };
  return <div className={css.host} role="img" aria-label={`Tampilan TV: ${TV_SCREEN_WORD[screen]} untuk ${tv.name}`} data-screen={screen}>
    {screen === "sambutan" ? <WelcomeSlide welcome={welcome} design={tv.design} contained /> : <ThankYouSlide name={tv.name} line={tv.thanks} />}
  </div>;
}

/** The two screens side by side, small: what the lobby TV will show, and the row that opens them. */
export function TvPair({ visit }: { visit: Visit }) {
  const tv = tvOf(visit);
  return <div className={css.pair}>
    {(["sambutan", "terima-kasih"] as const).map(screen => <figure key={screen}><TvSlideFrame visit={visit} screen={screen} tv={tv} /><figcaption>{TV_SCREEN_WORD[screen]}</figcaption></figure>)}
  </div>;
}
