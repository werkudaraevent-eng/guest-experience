import { TV_WELCOME_GREETING, type TvWelcome } from "@/lib/pra-wam/tv";
import { sayLongDate, tvOf, TV_LEAD_MIN, TV_DEFAULT_MIN, type Visit } from "@/lib/hosting/visit";
import { wib } from "./map";

/*
 * Hosting's visits on the lobby TV (8 Dec 2026), as the welcomes the board already draws. Pure, so
 * the rule is tested: a visit is welcomed from 30 minutes before it starts to its end (two hours
 * when no end time is given) and, unless that was turned off for the visit, thanked after it for as long as was set (an hour by default). Only what the TV shows leaves the
 * visit: the line big on the screen (the guests), the line under it (the company), the thanks and the photo.
 * No hours and no place (10 Dec 2026, the owner's ask): the welcome is the name, then the company.
 * The board is open to anyone who knows its address, so nothing else of the visit is here.
 */

const minutesOf = (time: string) => { const [hour = 0, minute = 0] = time.split(":").map(Number); return hour * 60 + minute; };

/** The welcomes and thanks that are on at `now` for today's visits, earliest visit first. */
export function hostingWelcomes(visits: Visit[], now: Date): TvWelcome[] {
  const stamp = wib(now.toISOString());
  const today = stamp.slice(0, 10);
  const minute = minutesOf(stamp.slice(11, 16));
  return visits.filter(visit => visit.date === today).sort((a, b) => a.time.localeCompare(b.time)).flatMap((visit): TvWelcome[] => {
    const start = minutesOf(visit.time);
    const end = visit.endTime ? minutesOf(visit.endTime) : start + TV_DEFAULT_MIN;
    const tv = tvOf(visit);
    const own = visit.tv?.design ? { design: tv.design } : {};
    const card = tv.theme === "klasik" ? {} : { card: { theme: tv.theme, layout: tv.layout, photos: tv.photos } };
    if (minute >= start - TV_LEAD_MIN && minute <= end) {
      // The welcome is always the Werkudara sign (12 Dec 2026); Klasik, Casual and Corporate are for the thanks only.
      return [{ id: `hosting-${visit.id}`, name: tv.name, greeting: `${TV_WELCOME_GREETING} di Werkudara`, note: tv.note, hours: "", place: "", image: tv.photo, ...own }];
    }
    if (tv.thanksOn && minute > end && minute <= end + tv.thanksMin) {
      return [{ id: `hosting-${visit.id}-terima-kasih`, name: tv.thanksName, greeting: "Terima kasih atas kunjungan Anda", note: tv.thanks, hours: "", place: "", image: tv.photo, thanks: true, date: sayLongDate(visit.date), ...(tv.theme !== "klasik" && tv.thanksNote ? { company: tv.thanksNote } : {}), ...own, ...card }];
    }
    return [];
  });
}
