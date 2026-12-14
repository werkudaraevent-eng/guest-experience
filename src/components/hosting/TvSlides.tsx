"use client";

import { WelcomeSlide } from "@/components/tv/TvTemplates";
import { ThemedCard } from "./ThemedCard";
import { cardCopy, type CardCopy, type TvCard } from "@/lib/hosting/card";
import { sayLongDate, tvOf, tvTimes, type TvDesign, type TvSetting, type Visit } from "@/lib/hosting/visit";
import "@fontsource/montserrat/500.css";
import css from "./tv.module.css";

/** Which screen of the visit: the welcome while the guests are in, the thanks after they leave. */
export type TvScreen = "sambutan" | "terima-kasih";
export const TV_SCREEN_WORD: Record<TvScreen, string> = { sambutan: "Sambutan", "terima-kasih": "Terima kasih" };
/** The thank-you sign's art: the welcome sign's own picture without its WELCOME (public/wam/tv-thanks-werkudara.webp). */
export const TV_THANKS_ART = "/wam/tv-thanks-werkudara.webp";

/** How big the name is set so that it keeps to the sign's middle: smaller when long, never cut. */
/** The name's size: by its longest line, and smaller again when Enter split it (two lines: at most "kecil", three or more: "mini"), so it stays in its band. */
const SIZES = ["besar", "sedang", "kecil", "mini"] as const;
const sizeOf = (name: string) => {
  const lines = name.split("\n").filter(line => line.trim());
  const longest = Math.max(0, ...lines.map(line => line.trim().length));
  const byLength = longest <= 14 ? 0 : longest <= 24 ? 1 : longest <= 44 ? 2 : 3;
  return SIZES[Math.max(byLength, lines.length >= 3 ? 3 : lines.length === 2 ? 2 : 0)];
};
/** The four lines of business the welcome sign carries; the portrait card draws them itself (the landscape art has them in its picture). */
const BUSINESS = [["Event", "Management"], ["Travel", "Services"], ["Creative", "Solution"], ["Wellness", "Experiences"]] as const;
/** The message keeps to five lines: set smaller as it gets longer, never cut. */
const lineSize = (line: string) => line.length <= 110 ? "besar" : line.length <= 170 ? "sedang" : "kecil";
/** "Kam, 10 Des" and "09.30 - 11.30" as the one short line under a screen; "≈" when the end time was only guessed. */
export const tvLine = (day: string, range: string, estimated = false) => `${day} · ${estimated ? "≈" : ""}${range.replace(" - ", "–")}`;

/**
 * The thank-you screen, a warm card in Werkudara's own look: the welcome sign's blue, mark and
 * batik; "Thank you" in its light-blue capitals, then "Terima kasih" in a large italic serif the
 * colour of warm paper, a gold flourish, the guests' name and one handwritten-style line, all in a
 * fine gold frame like a printed card with foil. The photo and plain designs follow the welcome's.
 * After the signage template (9 Dec 2026): the guest's name, then the message (up to five lines,
 * set smaller as it grows). 12 Dec 2026 (owner's feedback): more room around the gold line, no "Office Visit ·
 * Werkudara Group" line; only the date, at the foot just above the four lines of business.
 */
export function ThankYouSlide({ name, line, date = "", design = "werkudara", photo = "" }: { name: string; line: string; date?: string; design?: TvDesign; photo?: string }) {
  const sign = design === "werkudara";
  return <section className={css.thanks} data-design={design} aria-label={`Terima kasih untuk ${name}`}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {sign && <img className={css.art} src={TV_THANKS_ART} alt="" aria-hidden="true" />}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {design === "foto" && photo && <img className={css.photo} src={photo} alt="" aria-hidden="true" />}
    <span className={css.glow} aria-hidden />
    <span className={css.frame} aria-hidden />
    <span className={css.mark} aria-hidden />
    <p className={css.thanksEyebrow} aria-hidden>Thank you</p>
    <h1 className={css.thanksTitle} data-size={sizeOf(name)}>{name}</h1>
    <span className={css.flourish} aria-hidden><i /></span>
    <div className={css.thanksText}>
      {line && <p className={css.thanksLine} data-size={lineSize(line)}>{line}</p>}
    </div>
    <p className={css.thanksFoot} aria-hidden>
      {BUSINESS.map(([head, sub]) => <span key={head}>{head}<small>{sub}</small></span>)}
      <b><strong>Werkudara</strong> Group | werkudara.com</b>
    </p>
    {date && <p className={css.thanksMeta}><time>{date}</time></p>}
  </section>;
}

/** A signage card (Casual or Corporate) on the real TV board: kept 16:9 and centred, as large as the slide allows. Its words: boardCardCopy. */
export function ThemedBoard({ card, copy }: { card: TvCard; copy: CardCopy }) {
  return <div className={css.stage} data-theme={card.theme}>
    <div className={css.themedHost}><ThemedCard theme={card.theme} layout={card.layout} photos={card.photos} copy={copy} label={copy.title} /></div>
  </div>;
}

/**
 * The thank-you card on the real TV board: the card keeps its 16:9 shape on any screen (as the
 * welcome sign does), centred on its own blue and as large as the slide's room allows.
 */
export function ThankYouBoard({ name, line, date, design, photo }: { name: string; line: string; date: string; design?: TvDesign; photo?: string }) {
  return <div className={css.stage} data-design={design ?? "werkudara"}>
    <div className={`${css.host} ${css.stageCard}`}><ThankYouSlide name={name} line={line} date={date} design={design} photo={photo} /></div>
  </div>;
}

/**
 * One TV screen of a visit in a 16:9 box, drawn by the board's own slide so it is the same as on the TV.
 * Every design says the guests' name, then the company (the line under it), then its message; the
 * welcome has no hours or place (10 Dec 2026), the thanks keeps its date.
 */
export function TvSlideFrame({ visit, screen, tv = tvOf(visit) }: { visit: Visit; screen: TvScreen; tv?: TvSetting }) {
  const welcome = { id: visit.id, name: tv.name, greeting: "Selamat datang di Werkudara", note: tv.note, hours: "", place: "", image: tv.photo };
  // The welcome is always the Werkudara sign (12 Dec 2026); the card styles are for the thanks only.
  if (screen === "terima-kasih" && tv.theme !== "klasik") {
    const copy = cardCopy("terima-kasih", { name: tv.thanksName, company: tv.thanksNote, message: tv.thanks, date: sayLongDate(visit.date) });
    return <div className={css.host} role="img" aria-label={`Tampilan TV: ${TV_SCREEN_WORD[screen]} untuk ${tv.name}`} data-screen={screen}>
      <ThemedCard theme={tv.theme} layout={tv.layout} photos={tv.photos} copy={copy} />
    </div>;
  }
  return <div className={css.host} role="img" aria-label={`Tampilan TV: ${TV_SCREEN_WORD[screen]} untuk ${tv.name}`} data-screen={screen}>
    {screen === "sambutan" ? <WelcomeSlide welcome={welcome} design={tv.design} contained /> : <ThankYouSlide name={tv.thanksName} line={tv.thanks} date={sayLongDate(visit.date)} design={tv.design} photo={tv.photo} />}
  </div>;
}

/**
 * The two screens side by side, small, each with the day and hours it is on the TV: what the
 * lobby TV will show and when, outside the sheet that edits it.
 */
export function TvPair({ visit }: { visit: Visit }) {
  const tv = tvOf(visit);
  const times = tvTimes(visit);
  return <div className={css.pair}>
    {(["sambutan", "terima-kasih"] as const).map(screen => {
      const off = screen === "terima-kasih" && !tv.thanksOn;
      return <figure key={screen} data-off={off || undefined}>
        <TvSlideFrame visit={visit} screen={screen} tv={tv} />
        <figcaption><b>{TV_SCREEN_WORD[screen]}</b><span>{off ? "Tidak ditampilkan" : tvLine(times[screen].day, times[screen].range, times.estimated)}</span></figcaption>
      </figure>;
    })}
  </div>;
}
