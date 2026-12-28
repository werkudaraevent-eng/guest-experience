import { clock, type Lang } from "@/lib/main-wam/i18n";
import { wibTime } from "@/lib/main-wam/rundown";

/*
 * When a choice closes, in WIB as the rest of the app: "Selasa 18.00" on a chip, and
 * "Selasa, 6 Januari 18.00" in a sentence (English: "Tuesday 18:00", "Tuesday 6 January 18:00"). Pure.
 */

const LONG = {
  id: new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" }),
  en: new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" }),
};

function parts(iso: string, lang: Lang) {
  return Object.fromEntries(LONG[lang].formatToParts(new Date(iso)).map(part => [part.type, part.value]));
}

/** "18.00" / "18:00". */
export const timeOf = (iso: string, lang: Lang) => clock(lang, wibTime(iso));

/** "Selasa 18.00". */
export function dayTime(iso: string, lang: Lang): string {
  return `${parts(iso, lang).weekday} ${timeOf(iso, lang)}`;
}

/** "Selasa, 6 Januari" / "Tuesday 6 January". */
export function longDate(iso: string, lang: Lang): string {
  const p = parts(iso, lang);
  return `${p.weekday}${lang === "en" ? "" : ","} ${p.day} ${p.month}`;
}

/** "Selasa, 6 Januari 18.00" / "Tuesday 6 January 18:00". */
export const fullDayTime = (iso: string, lang: Lang) => `${longDate(iso, lang)} ${timeOf(iso, lang)}`;
