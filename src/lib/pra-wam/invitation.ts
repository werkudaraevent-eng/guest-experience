import { z } from "zod";
import { icsFold, icsStamp, icsText } from "@/lib/ics";

/*
 * Undangan ITAMxBOD 2026 (14 Des 2026): the invitation each person sees full-screen on opening the app.
 * It is not a separate list: it is the person's own published session that Admin WAM marked as an
 * invitation (pw_sessions.invite), titled "<Departemen> × BOD". Date, time and place are the session's,
 * so a change in Admin shows in the invitation at once. The answer (hadir / berhalangan) is kept in
 * pw_invite_rsvps; checking in is a different thing, done on the tablet with the face (mode tablet).
 */

export const INVITE_EVENT = "ITAMxBOD 2026";
export const INVITE_TAGLINE = "A Journey to Tomorrow, Together";
export const INVITE_TEASER = `Temukan sosok di balik bayangan ini saat ${INVITE_EVENT}.`;
export const INVITE_PAGE = "https://journey.werkudara.group/wam";
const TITLE_SUFFIX = /\s*[×x]\s*BOD\s*$/i;

export type RsvpStatus = "hadir" | "izin";
export const rsvpSchema = z.object({ sessionId: z.string().uuid(), status: z.enum(["hadir", "izin"]) }).strict();

/** One invitation session as the database holds it. */
export type InviteSession = { id: string; title: string; startsAt: string; endsAt: string; place: string };

/** What the screen needs to draw one person's invitation. */
export type InvitationData = {
  sessionId: string;
  person: string;
  department: string;
  /** "Hari 1": the day's place among the invitation days; "Sesi 1": the session's place within its day. */
  dayNo: number;
  sessionNo: number;
  startsAt: string;
  endsAt: string;
  place: string;
  /** The person's tokoh picture, shown only as a dark silhouette; null draws the generic one. */
  silhouette: string | null;
  response: RsvpStatus | null;
  /** The panitia has seated this session: the "Lihat Tempat Duduk Saya" button is offered after Hadir. */
  seatsReady: boolean;
};

/** "Sales & Marketing × BOD" → "Sales & Marketing". */
export const departmentOf = (title: string) => title.replace(TITLE_SUFFIX, "").trim() || title.trim();

const WIB = "Asia/Jakarta";
const wibDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: WIB }).format(new Date(iso));
/** "Senin, 14 Desember 2026" */
export const dateLong = (iso: string) => new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: WIB }).format(new Date(iso));
const clock = (iso: string) => new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: WIB }).format(new Date(iso)).replace(":", ".");
/** "09.00 – 11.00 WIB" */
export const timeSpan = (startsAt: string, endsAt: string) => `${clock(startsAt)} – ${clock(endsAt)} WIB`;

/** Each session's day (1, 2, …) among the invitation days and its place (1, 2, …) within that day, by start time. */
export function rankSessions(sessions: InviteSession[]): Map<string, { day: number; session: number }> {
  const sorted = [...sessions].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const days = [...new Set(sorted.map(item => wibDay(item.startsAt)))];
  const perDay = new Map<string, number>();
  const out = new Map<string, { day: number; session: number }>();
  for (const item of sorted) {
    const day = wibDay(item.startsAt);
    const nth = (perDay.get(day) ?? 0) + 1;
    perDay.set(day, nth);
    out.set(item.id, { day: days.indexOf(day) + 1, session: nth });
  }
  return out;
}

/** The invitation to show: the person's earliest session that has not ended; none once they are all over. */
export function pickInvitation(all: InviteSession[], mine: ReadonlySet<string>, now: Date): InviteSession | null {
  return [...all].filter(item => mine.has(item.id) && Date.parse(item.endsAt) > now.getTime()).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0] ?? null;
}

/** The invitation as a calendar file (saved after "Hadir"). A stable UID means saving it twice updates the entry. */
export function invitationCalendar(item: InviteSession, now = Date.now()): string {
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Werkudara//Journey//ID", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsText(INVITE_EVENT)}`,
    "BEGIN:VEVENT", `UID:invite-${item.id}@journey.werkudara.group`, `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${icsStamp(item.startsAt)}`, `DTEND:${icsStamp(item.endsAt)}`,
    `SUMMARY:${icsText(`${INVITE_EVENT} · ${departmentOf(item.title)}`)}`,
    `DESCRIPTION:${icsText(`${INVITE_TAGLINE}\nAbsen pakai wajah di tablet saat tiba.\n${INVITE_PAGE}`)}`, `URL:${INVITE_PAGE}`,
    ...(item.place ? [`LOCATION:${icsText(item.place)}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(INVITE_EVENT)}`, "TRIGGER:-PT30M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.map(icsFold).join("\r\n") + "\r\n";
}
