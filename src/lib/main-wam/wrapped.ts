import { sortStandings, standingTotal, type GroupStanding } from "./klasemen";

/*
 * WAM 2026 Wrapped v2 (owner, 23 Dec 2026: built as designed, revised later): the person's four days from what is
 * saved. Every part stands alone and is null when there is nothing to tell: the screen then says so plainly and never
 * shows a made-up number. src/lib/server/main-wam/wrapped.ts reads the tables; the pure steps are here (tested).
 */

export type WrappedAttendance = {
  /** Sessions with Absen the person checked in to, of `total` (published sessions that use Absen). */
  attended: number;
  total: number;
  first: string | null;
  /** The attended session with the most Momen photos; null when none of them has a photo. */
  lively: string | null;
  last: string | null;
};

export type WrappedMomen = {
  /** Photos the person posted that are shown in Momen. */
  uploaded: number;
  /** Photos of others that tag the person. */
  tagged: number;
  /** The person's photo with the most reactions from others; null when no photo has a reaction yet. */
  top: { src: string | null; reactions: number; session: string | null } | null;
};

export type WrappedTeam = {
  /** The kelompok's name; null when the person is in none. */
  name: string | null;
  /** 1 = first in the Klasemen; null while nothing is scored or the person has no kelompok. */
  rank: number | null;
  /** How many others are in the kelompok. */
  mates: number;
  /** Personal points and Misi done (Riwayat poin); null when the ledger cannot be read. */
  points: number | null;
  missions: number | null;
  /** The person's own Jejak karbon and the average of everyone, kg CO2e; null when not counted yet. */
  carbonKg: number | null;
  carbonAverageKg: number | null;
};

export type WrappedVideo = { src: string; poster: string | null };

export type WrappedData = {
  name: string;
  attendance: WrappedAttendance | null;
  momen: WrappedMomen | null;
  team: WrappedTeam | null;
  /** The BOD's video; null until it is uploaded (the closing slide then says it is coming). */
  video: WrappedVideo | null;
};

/** The BOD's closing video ("Someone wants to say hi"): no file yet. Set the address here once it is uploaded. */
export const WRAPPED_BOD_VIDEO: WrappedVideo | null = null;

export type WrappedSessionRow = { id: string; title: string; startsAt: string; status: string; usesAttendance: boolean };

/**
 * Kehadiran: sessions with Absen attended of those published, the first and last attended, and the most lively one
 * (the most Momen photos). Null when the event has no session with Absen or the person has no check-in.
 */
export function summarizeAttendance(sessions: readonly WrappedSessionRow[], attendedIds: readonly string[], photoSessionIds: readonly (string | null)[]): WrappedAttendance | null {
  const counted = sessions.filter(session => session.status === "terbit" && session.usesAttendance);
  if (!counted.length) return null;
  const mine = new Set(attendedIds);
  const attended = counted.filter(session => mine.has(session.id)).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  if (!attended.length) return null;
  const photos = new Map<string, number>();
  for (const id of photoSessionIds) if (id) photos.set(id, (photos.get(id) ?? 0) + 1);
  let lively: WrappedSessionRow | null = null;
  for (const session of attended) if ((photos.get(session.id) ?? 0) > (lively ? photos.get(lively.id) ?? 0 : 0)) lively = session;
  return { attended: attended.length, total: counted.length, first: attended[0].title, lively: lively?.title ?? null, last: attended[attended.length - 1].title };
}

/** The photo with the most reactions (the earlier one on a tie); null when none has a reaction. */
export function topPhoto<T extends { id: string; takenAt: string }>(photos: readonly T[], reactions: ReadonlyMap<string, number>): (T & { reactions: number }) | null {
  let best: (T & { reactions: number }) | null = null;
  for (const photo of photos) {
    const count = reactions.get(photo.id) ?? 0;
    if (count <= 0) continue;
    if (!best || count > best.reactions || (count === best.reactions && Date.parse(photo.takenAt) < Date.parse(best.takenAt))) best = { ...photo, reactions: count };
  }
  return best;
}

/**
 * The person's kelompok in the Klasemen: its name, its place (kelompok with the same total share a place) and how many
 * others are in it. No place while nothing is scored yet. Null name when the person is in no kelompok.
 */
export function teamPlace(standings: readonly GroupStanding[], personId: string): Pick<WrappedTeam, "name" | "rank" | "mates"> {
  const own = standings.find(group => group.members.some(member => member.id === personId));
  if (!own) return { name: null, rank: null, mates: 0 };
  const sorted = sortStandings(standings);
  const total = standingTotal(own);
  const scored = sorted.some(group => standingTotal(group) > 0);
  return { name: own.name, rank: scored ? 1 + sorted.filter(group => standingTotal(group) > total).length : null, mates: Math.max(0, own.members.length - 1) };
}

/** 3400 → "3.400" (id-ID). */
export const wrappedNumber = (value: number): string => Math.round(value).toLocaleString("id-ID");

/** 12.43 → "12,4 kg"; 15 → "15 kg". */
export const wrappedKg = (value: number): string => `${value.toLocaleString("id-ID", { maximumFractionDigits: 1 })} kg`;

/** The lines of the share card, only those with data (a card never shows a made-up number). */
export function shareLines(data: WrappedData): { label: string; value: string }[] {
  const lines: { label: string; value: string }[] = [];
  if (data.attendance) lines.push({ label: "Sesi hadir", value: `${data.attendance.attended}/${data.attendance.total}` });
  if (data.momen) lines.push({ label: "Foto", value: wrappedNumber(data.momen.uploaded) });
  if (data.team?.points != null) lines.push({ label: "Poin", value: wrappedNumber(data.team.points) });
  if (data.team?.name) lines.push({ label: "Tim", value: data.team.rank ? `#${data.team.rank} ${data.team.name}` : data.team.name });
  return lines;
}

/** "Rani · OPUS", or the name alone. */
export const shareTitle = (data: WrappedData): string => (data.team?.name ? `${data.name} · ${data.team.name}` : data.name);
