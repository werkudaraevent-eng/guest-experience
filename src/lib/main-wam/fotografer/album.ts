import { clock, shortDate, t, type Lang } from "@/lib/main-wam/i18n";
import { eventDates, timeRange, wibDate, wibTime } from "@/lib/main-wam/rundown";
import type { MainWamEventInfo, MwSession } from "@/lib/main-wam/types";
import type { AlbumChoice, AlbumKey, AlbumKind, AlbumSummary } from "./types";

/*
 * Albums of the photographer gallery: one album per photographer per "place" a photo belongs to: a session of the
 * rundown, a day of the event, or "Umum" (not tied to anything). The key is what the portal sends; the server turns
 * it into an album (creating it the first time) and checks that a session is a published one. Pure.
 */

export const ALBUM_UMUM = "umum";
const DAY_KEY = /^hari:(\d{4}-\d{2}-\d{2})$/;
const SESSION_KEY = /^sesi:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
/** Any key the database accepts (the same patterns as its check). */
export const ALBUM_KEY_PATTERN = /^(umum|hari:\d{4}-\d{2}-\d{2}|sesi:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

/** What the photographers' portal sends in place of an album: the server files the photo under the day it was taken. Never kept. */
export const AUTO_ALBUM = "otomatis";

export const dayKey = (date: string): AlbumKey => `hari:${date}`;
export const sessionKey = (id: string): AlbumKey => `sesi:${id.toLowerCase()}`;

/** What a key stands for, or null when it is not a key. */
export function parseAlbumKey(key: string): { kind: "umum" } | { kind: "hari"; day: string } | { kind: "sesi"; sessionId: string } | null {
  if (key === ALBUM_UMUM) return { kind: "umum" };
  const day = DAY_KEY.exec(key);
  if (day && Number.isFinite(Date.parse(`${day[1]}T12:00:00Z`))) return { kind: "hari", day: day[1] };
  const session = SESSION_KEY.exec(key);
  if (session) return { kind: "sesi", sessionId: session[1] };
  return null;
}

type Event = Pick<MainWamEventInfo, "startDate" | "endDate">;

/**
 * The album of a photo nobody chose one for: the event day it was taken on (WIB), else Umum. A day and not a session,
 * because sessions run side by side (Theme Park and the BOD meeting) and a camera's clock is easily minutes off.
 */
export function autoAlbumKey(takenAt: string, event: Event): AlbumKey {
  const date = wibDate(takenAt);
  return eventDates(event).includes(date) ? dayKey(date) : ALBUM_UMUM;
}
type PublishedSession = Pick<MwSession, "id" | "title" | "startsAt" | "endsAt" | "sort" | "status" | "kind">;

/**
 * The album picker: Umum first, then each day of the event as "Seluruh hari" and, under it, that day's published
 * sessions in time order (meals and trips are sessions too and are kept: a photographer shoots them as well).
 */
export function albumChoices(sessions: readonly PublishedSession[], event: Event, lang: Lang = "id"): AlbumChoice[] {
  const dates = eventDates(event);
  // Only the days of the event itself (Persiapan, H-n, is not shot), and the sessions on them.
  const live = sessions.filter(session => session.status === "terbit" && dates.includes(wibDate(session.startsAt)));
  const out: AlbumChoice[] = [{ key: ALBUM_UMUM, kind: "umum", title: t(lang, "fotografer.album.umum"), subtitle: t(lang, "fotografer.album.umumNote"), day: null }];
  for (const date of dates) {
    const ofDay = live.filter(session => wibDate(session.startsAt) === date).sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.sort - b.sort);
    out.push({ key: dayKey(date), kind: "hari", title: t(lang, "fotografer.album.dayAll"), subtitle: `${shortDate(lang, date)} · ${t(lang, "fotografer.album.dayNote")}`, day: date });
    for (const session of ofDay) {
      out.push({ key: sessionKey(session.id), kind: "sesi", title: session.title, subtitle: `${shortDate(lang, date)} · ${timeRange(session, lang)}`, day: date });
    }
  }
  return out;
}

/**
 * The title an album is kept with when it is first made: a session's own title; "Umum" and "Seluruh hari" in Indonesian
 * (the app writes those two in the reader's language from the album's kind: albumTitle). A renamed session does not rename old albums.
 */
export function albumTitleFor(key: AlbumKey, sessions: readonly Pick<MwSession, "id" | "title">[]): string | null {
  const parsed = parseAlbumKey(key);
  if (!parsed) return null;
  if (parsed.kind === "umum") return t("id", "fotografer.album.umum");
  if (parsed.kind === "hari") return t("id", "fotografer.album.dayAll");
  return sessions.find(session => session.id === parsed.sessionId)?.title ?? null;
}

/** The title to show: "Umum" and "Seluruh hari" in the reader's language, a session album under its kept title. */
export function albumTitle(album: { kind: AlbumKind; title: string }, lang: Lang): string {
  return album.kind === "umum" ? t(lang, "fotografer.album.umum") : album.kind === "hari" ? t(lang, "fotografer.album.dayAll") : album.title;
}

/** An album's kind from its key (the database keeps it as a column too). */
export const albumKindOf = (key: AlbumKey): AlbumKind => parseAlbumKey(key)?.kind ?? "umum";

/** The WIB day an album sits under in the app's list ("" = Umum, shown last). */
export const albumDay = (album: Pick<AlbumSummary, "day">) => album.day ?? "";

/**
 * Albums grouped by day for the app: the newest day first, inside a day the album of the latest session first (then
 * the whole-day album, then by photographer name); "Umum" albums go last as one group with no day.
 */
export function groupAlbums<T extends Pick<AlbumSummary, "id" | "day" | "sortAt" | "kind" | "title" | "photographer">>(albums: readonly T[]): { day: string | null; albums: T[] }[] {
  const days = [...new Set(albums.map(album => album.day ?? ""))].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : b.localeCompare(a)));
  return days.map(day => ({
    day: day || null,
    albums: albums.filter(album => (album.day ?? "") === day).sort((a, b) => {
      const kindOrder = (album: T) => (album.kind === "sesi" ? 0 : album.kind === "hari" ? 1 : 2);
      return kindOrder(a) - kindOrder(b) || (b.sortAt ?? "").localeCompare(a.sortAt ?? "") || a.photographer.name.localeCompare(b.photographer.name) || a.id.localeCompare(b.id);
    }),
  }));
}

/** The address of every shown album together, in place of an album's id. */
export const ALL_ALBUMS = "semua";

/** The WAM team's one entry among the photographers (server fotografer/team.ts): the interns and Panitia WAM upload as it, from the app. */
export const TEAM_ID = "7ea30000-2027-4105-8108-000000000001";
export const TEAM_NAME = "Tim WAM";
/** Whose photos: the photographers' from outside (by link) or the team's (owner, 2 Jan 2027: "dipisah saja agar bisa membedakan"). A tab each in Galeri, a section each in Admin; also the scope of "Semua" in that tab. */
export const PHOTO_SOURCES = ["fotografer", "tim"] as const;
export type PhotoSource = (typeof PHOTO_SOURCES)[number];
export const sourceOf = (photographerId: string): PhotoSource => (photographerId === TEAM_ID ? "tim" : "fotografer");

/** A session, a day or Umum in the app's Galeri: the albums of every photographer and of the team for it, as one. */
export type AlbumPlace = { /** The first album's id: what ?album= and the requests carry. */ id: string; kind: AlbumKind; title: string; day: string | null; photos: number; names: string[]; cover: string | null; albumIds: string[] };

const creditOf = (photographer: AlbumSummary["photographer"]) => [photographer.name, photographer.label].filter(Boolean).join(" · ");
/** Who took the photos of these albums, each once. */
export const albumCredits = (albums: readonly Pick<AlbumSummary, "photographer">[]) => [...new Set(albums.map(album => creditOf(album.photographer)))];

/** The places to choose from, in the order of `groupAlbums` (the newest day first, its latest session first, Umum last). */
export function albumPlaces(albums: readonly AlbumSummary[]): AlbumPlace[] {
  const places = new Map<string, AlbumSummary[]>();
  for (const album of groupAlbums(albums).flatMap(group => group.albums)) places.set(album.key, [...(places.get(album.key) ?? []), album]);
  return [...places.values()].map(list => ({
    id: list[0].id, kind: list[0].kind, title: list[0].title, day: list[0].day, photos: list.reduce((sum, album) => sum + album.photos, 0),
    names: albumCredits(list), cover: list.find(album => album.cover)?.cover ?? null, albumIds: list.map(album => album.id),
  }));
}

/** The heading of a day group ("Sel, 5 Jan"), or "Umum" for the group without a day. */
export const dayHeading = (day: string | null, lang: Lang) => (day ? shortDate(lang, day) : t(lang, "fotografer.album.umum"));

/** "2027-01-05T09:30:00+07:00" of a session start, for sorting an album (the clock of the session, WIB). */
export const sessionSortAt = (session: Pick<MwSession, "startsAt">) => session.startsAt;
/** The first moment of a WIB day. */
export const daySortAt = (day: string) => `${day}T00:00:00+07:00`;

/** The clock of a time in the app's language, for the portal's captions ("09.12"). */
export const clockOf = (iso: string, lang: Lang) => clock(lang, wibTime(iso));
