import { clock, shortDate, t, type Lang } from "@/lib/main-wam/i18n";
import { teamAverage } from "@/lib/main-wam/klasemen";
import { wibDate, wibTime } from "@/lib/main-wam/rundown";
import type { MwSession } from "@/lib/main-wam/types";
import { effectiveRules, publicRules, ruleDisplays, timesOf, type PublicRule } from "./rules";
import type { MissionKind, MissionScope, MissionSettings, MwCompletion, MwMission } from "./types";
import { canResend } from "./verify";

/*
 * The missions as a participant sees them: which are still to do, which are done, which wait for an
 * admin, which have not opened or have closed; the words of their requirements; the filter and the
 * order of the Misi page; the one Beranda's card points at. Pure: tested without a server.
 */

/** todo: not sent; pending: sent, being checked; review: panitia must look; rejected: turned down; done: approved. */
export type MissionStatus = "todo" | "pending" | "review" | "rejected" | "done";
export type MissionAvailability = "buka" | "belum" | "tutup";

/** One mission for one person, JSON-safe (it travels to the browser). */
export type MissionItem = {
  id: string;
  title: string;
  description: string;
  kind: MissionKind;
  points: number;
  status: MissionStatus;
  availability: MissionAvailability;
  placeName: string;
  hasPlace: boolean;
  /** The radius that applies (the mission's own, else the default). */
  radiusM: number;
  sessionId: string | null;
  sessionTitle: string | null;
  credit: MwMission["credit"];
  review: boolean;
  opensAt: string | null;
  closesAt: string | null;
  /** Why a proof was turned down (the automatic checks or a reviewer), shown with "Kirim ulang". */
  rejectedNote: string;
  /** The TNC as the phone gets it (no coordinates): rules.ts. A photo mission always has some. */
  rules: PublicRule[];
  /** Proofs sent so far, and the limit (batas_kali; null = none). */
  attempts: number;
  maxAttempts: number | null;
  /** kelompok: one proof counts for the whole kelompok; mandiri (or absent): the person's own. */
  scope?: MissionScope;
  /** kelompok: the groupmate whose proof stands for the kelompok (null: the person's own, or none). */
  sentBy?: string | null;
};

export function availabilityOf(mission: Pick<MwMission, "opensAt" | "closesAt">, now: Date): MissionAvailability {
  if (mission.opensAt && Date.parse(mission.opensAt) > now.getTime()) return "belum";
  if (mission.closesAt && Date.parse(mission.closesAt) <= now.getTime()) return "tutup";
  return "buka";
}

const statusOf = (completion: Pick<MwCompletion, "status"> | undefined): MissionStatus => {
  if (!completion) return "todo";
  switch (completion.status) {
    case "disetujui": return "done";
    case "dikirim": case "diperiksa": return "pending";
    case "perlu_ditinjau": case "menunggu": return "review";
    case "ditolak": return "rejected";
  }
};

/** The active missions in the admin's order, each with this person's state. */
export function missionItems(
  missions: readonly MwMission[],
  completions: readonly (Pick<MwCompletion, "missionId" | "status" | "reviewNote"> & { attempts?: number; sentBy?: string | null })[],
  context: { sessions: readonly Pick<MwSession, "id" | "title">[]; settings: Pick<MissionSettings, "defaultRadiusM">; now: Date },
): MissionItem[] {
  const byMission = new Map(completions.map(completion => [completion.missionId, completion]));
  const sessions = new Map(context.sessions.map(session => [session.id, session.title]));
  return missions
    .filter(mission => mission.active)
    .sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title, "id"))
    .map(mission => {
      const completion = byMission.get(mission.id);
      const rules = effectiveRules(mission, context.settings.defaultRadiusM);
      return {
        id: mission.id, title: mission.title, description: mission.description, kind: mission.kind, points: mission.points,
        status: statusOf(completion), availability: availabilityOf(mission, context.now),
        placeName: mission.placeName, hasPlace: mission.latitude !== null && mission.longitude !== null, radiusM: mission.radiusM ?? context.settings.defaultRadiusM,
        sessionId: mission.sessionId, sessionTitle: mission.sessionId ? sessions.get(mission.sessionId) ?? null : null,
        credit: mission.credit, review: mission.review, opensAt: mission.opensAt, closesAt: mission.closesAt,
        rejectedNote: completion?.status === "ditolak" ? completion.reviewNote : "",
        rules: mission.kind === "foto" ? publicRules(rules) : [], attempts: completion?.attempts ?? (completion ? 1 : 0), maxAttempts: timesOf(rules),
        scope: mission.scope ?? "mandiri", sentBy: completion?.sentBy ?? null,
      };
    });
}

export type MissionSummary = { total: number; done: number; pending: number; availablePoints: number; earnedPoints: number };
export function summarize(items: readonly MissionItem[]): MissionSummary {
  const done = items.filter(item => item.status === "done");
  const open = items.filter(item => item.status !== "done" && item.availability !== "tutup");
  return {
    total: items.length, done: done.length, pending: items.filter(item => item.status === "pending" || item.status === "review").length,
    availablePoints: open.reduce((sum, item) => sum + item.points, 0), earnedPoints: done.reduce((sum, item) => sum + item.points, 0),
  };
}

/** A mission photo someone tagged me in (the Misi page lists it with "Lepas tag"). */
export type TaggedIn = { photoId: string; byName: string; /** Empty: a regular Momen photo, not one made for a mission. */ missionTitle: string };

/**
 * A photo of mine that meets a mission, found by detection (detect.ts): "diajukan" = sent by itself (it can be taken back
 * while nobody has decided), "saran" = only offered (the person taps Ajukan). `state` is where the mission stands for me now.
 */
export type FromPhoto = {
  photoId: string;
  missionId: string;
  title: string;
  points: number;
  outcome: "diajukan" | "saran";
  status: "cocok" | "mungkin";
  state: MissionStatus;
  canTakeBack: boolean;
  /** Mode demo only: the picture to show (an SVG), since a demo photo is not in storage. */
  thumb?: string;
};

/** What the Beranda card and the Misi page get (JSON-safe, nothing about where a mission is or who else did it). */
/**
 * The kelompok's points: the Misi kelompok it has done (approved), plus the average of ALL its members'
 * Misi mandiri points (teamAverage, as in the Klasemen). A Misi mandiri counts twice on purpose: in full for
 * the person (Peringkat, WLM) and in that average for the kelompok (Klasemen). A Misi kelompok counts for the kelompok, and reaches the members' personal
 * points only as an even share (groupShares).
 */
export function groupPointsOf(items: readonly Pick<MissionItem, "scope" | "status" | "points">[], memberMandiri: readonly number[]): { total: number; kelompok: number; mandiri: number } {
  const kelompok = items.filter(item => item.scope === "kelompok" && item.status === "done").reduce((sum, item) => sum + item.points, 0);
  const mandiri = teamAverage(memberMandiri.reduce((sum, points) => sum + points, 0), memberMandiri.length);
  return { total: kelompok + mandiri, kelompok, mandiri };
}

/**
 * Each member's even share of the kelompok's Misi kelompok points, added to their personal points
 * (Peringkat, WLM). A Misi kelompok counts once for its kelompok (the highest approved entry), and the
 * kelompok's sum is split evenly over its members, rounded to whole points.
 */
export function groupShares(
  entries: readonly { employeeId: string; points: number; missionId: string | null }[],
  sharedMissions: ReadonlySet<string>,
  members: readonly { employeeId: string; groupId: string }[],
): Map<string, number> {
  const groupOf = new Map(members.map(member => [member.employeeId, member.groupId]));
  const best = new Map<string, number>();
  for (const entry of entries) {
    const group = groupOf.get(entry.employeeId);
    if (!group || !entry.missionId || !sharedMissions.has(entry.missionId)) continue;
    const key = `${group}|${entry.missionId}`;
    best.set(key, Math.max(best.get(key) ?? 0, entry.points));
  }
  const pool = new Map<string, number>();
  for (const [key, points] of best) { const group = key.split("|")[0]; pool.set(group, (pool.get(group) ?? 0) + points); }
  const size = new Map<string, number>();
  for (const member of members) size.set(member.groupId, (size.get(member.groupId) ?? 0) + 1);
  const out = new Map<string, number>();
  for (const member of members) {
    const total = pool.get(member.groupId) ?? 0;
    if (total > 0) out.set(member.employeeId, Math.round(total / (size.get(member.groupId) ?? 1)));
  }
  return out;
}

export type MisiView = {
  migrated: boolean;
  /** The person's kelompok (published), shown on the Kelompok tab. */
  group?: { number: number; name: string } | null;
  /** Mode demo's sample stands in: nothing can be saved. */
  sample: boolean;
  items: MissionItem[];
  summary: MissionSummary;
  /** The person's points: the ledger's sum, manual rows too. */
  points: number;
  /** The person's even share of the kelompok's Misi kelompok points, already inside `points`. */
  groupShare?: number;
  /** The kelompok's points (groupPointsOf); null without a published kelompok. */
  groupPoints?: { total: number; kelompok: number; mandiri: number } | null;
  /** How many people the kelompok has (the Misi kelompok points are split over them); absent without a kelompok. */
  memberCount?: number;
  /** The points of the person's own Misi mandiri done (whole, never split); absent in older answers. */
  misiPoints?: number;
  place: { rank: number; of: number } | null;
  /** The kelompok's place among the kelompok by Misi points (the Kelompok tab shows it); null/absent while closed or without a kelompok. */
  groupPlace?: { rank: number; of: number } | null;
  leaderboardOpen: boolean;
  /** Photos I am tagged in (still on). */
  taggedIn: TaggedIn[];
  /** "Cocok dari fotomu": my Momen photos that meet a mission (sent or offered). Absent before detection exists. */
  fromPhotos?: FromPhoto[];
  /** My switch "Deteksi misi otomatis" (default on); false = only suggestions. */
  autoDetect?: boolean;
  /** The switch can be saved (the migration has run); false = suggestions only until then. */
  autoDetectSaved?: boolean;
};

/**
 * Where a mission not done yet stands in its list: a turned down one that can be sent again first (it asks for
 * something), then the open ones, then the ones not open yet, and last what nobody can send any more.
 */
const todoRank = (item: MissionItem): number => {
  if (item.status === "rejected") return canResend("ditolak", item.attempts, item.maxAttempts) && item.availability !== "tutup" ? 0 : 3;
  return item.availability === "buka" ? 1 : item.availability === "belum" ? 2 : 3;
};

/**
 * The three groups of the page: "Belum dikerjakan" (not sent, or turned down), "Sedang diperiksa" (sent: being checked
 * or waiting for panitia) and "Selesai" (approved). Highest points first; the admin's order is kept for equal points.
 */
export function sections(items: readonly MissionItem[]): { todo: MissionItem[]; waiting: MissionItem[]; done: MissionItem[] } {
  const shown = [...items].sort((a, b) => b.points - a.points);
  const waits = (item: MissionItem) => item.status === "pending" || item.status === "review";
  return {
    todo: shown.filter(item => item.status !== "done" && !waits(item)).sort((a, b) => todoRank(a) - todoRank(b)),
    waiting: shown.filter(waits),
    done: shown.filter(item => item.status === "done"),
  };
}

/** The one opening time of a list where nothing is open yet, to say it once above the list; null when they differ. */
export function sharedOpening(items: readonly Pick<MissionItem, "availability" | "opensAt">[]): string | null {
  const opensAt = items[0]?.opensAt ?? null;
  return opensAt && items.every(item => item.availability === "belum" && item.opensAt === opensAt) ? opensAt : null;
}

/** Can the person start it now from the app (a sesi mission is done at its session, not here)? */
export const canStart = (item: Pick<MissionItem, "status" | "availability" | "attempts" | "maxAttempts">) =>
  (item.status === "todo" || (item.status === "rejected" && canResend("ditolak", item.attempts, item.maxAttempts))) && item.availability === "buka";

/* ── Words ────────────────────────────────────────────────────────────────────────────────────── */

export type RequirementIcon = "camera" | "map-pin" | "users" | "clock" | "shield-check" | "tag" | "pose" | "repeat";
export type Requirement = { icon: RequirementIcon; title: string; note?: string };

/** The short chips under a mission's title ("Foto langsung", "Lokasi aktif"). */
export function chipsOf(item: Pick<MissionItem, "kind"> & { rules?: readonly PublicRule[] }, lang: Lang = "id"): Requirement[] {
  if (item.kind === "foto" && item.rules?.length) return ruleDisplays(item.rules, lang).flatMap(rule => rule.chips.map(title => ({ icon: rule.icon, title })));
  if (item.kind === "foto") return [{ icon: "camera", title: t(lang, "misi.req.photo") }, { icon: "map-pin", title: t(lang, "misi.req.location") }];
  if (item.kind === "checkin") return [{ icon: "map-pin", title: t(lang, "misi.req.checkin") }];
  return [{ icon: "users", title: t(lang, "misi.req.session") }];
}

/** When, in short: "Sel, 5 Jan 21.00". */
export const whenOf = (iso: string, lang: Lang = "id") => `${shortDate(lang, wibDate(iso))} ${clock(lang, wibTime(iso))}`;

/** "Syarat dapat poin": what the mission asks, in order (the sheet shows it). */
export function rulesOf(item: MissionItem, lang: Lang = "id"): Requirement[] {
  if (item.kind === "foto" && item.rules.length) return ruleDisplays(item.rules, lang).map(rule => ({ icon: rule.icon, title: rule.title, ...(rule.note ? { note: rule.note } : {}) }));
  const place = item.placeName || t(lang, "misi.place.generic");
  const out: Requirement[] = [];
  if (item.kind === "foto") {
    out.push({ icon: "camera", title: t(lang, "misi.rule.photo.title"), note: t(lang, "misi.rule.photo.note") });
    out.push(item.hasPlace
      ? { icon: "map-pin", title: t(lang, "misi.rule.place.title"), note: t(lang, "misi.rule.place.photoNote", { radius: item.radiusM, place }) }
      : { icon: "map-pin", title: t(lang, "misi.rule.location.title"), note: t(lang, "misi.rule.location.note") });
  } else if (item.kind === "checkin") {
    out.push({ icon: "map-pin", title: t(lang, "misi.rule.place.title"), note: t(lang, "misi.rule.place.checkinNote", { radius: item.radiusM, place }) });
  } else {
    out.push({
      icon: "users",
      title: item.sessionTitle ? t(lang, "misi.rule.session.title", { session: item.sessionTitle }) : t(lang, "misi.rule.session.titleAny"),
      note: t(lang, item.credit === "absen" ? "misi.rule.session.absen" : "misi.rule.session.panitia"),
    });
  }
  if (item.review) out.push({ icon: "shield-check", title: t(lang, "misi.rule.review.title"), note: t(lang, "misi.rule.review.note") });
  const once = t(lang, item.kind === "foto" ? "misi.rule.once.photo" : item.kind === "checkin" ? "misi.rule.once.checkin" : "misi.rule.once.session");
  if (item.closesAt) out.push({ icon: "clock", title: t(lang, "misi.rule.window.until", { when: whenOf(item.closesAt, lang) }), note: `${t(lang, "misi.rule.once.title")} · ${once}` });
  else if (item.opensAt && item.availability === "belum") out.push({ icon: "clock", title: t(lang, "misi.rule.window.from", { when: whenOf(item.opensAt, lang) }), note: `${t(lang, "misi.rule.once.title")} · ${once}` });
  else out.push({ icon: "clock", title: t(lang, "misi.rule.once.title"), note: once });
  return out;
}

/**
 * A department as a short label for the Peringkat ("Sales & Marketing" → "SM", "Center of Excellence" → "CoE",
 * "HRGA" stays). A name that is already short, one word, is kept as it is.
 */
export function abbreviateDepartment(name: string): string {
  const clean = name.trim();
  if (!clean) return "";
  const words = clean.split(/\s+/).filter(word => !/^(&|dan|and|\/|-)$/i.test(word));
  if (words.length <= 1) return clean.length <= 8 ? clean : clean.slice(0, 4).toUpperCase();
  return words.map(word => (/^[a-z]/.test(word) ? word[0] : word[0].toUpperCase())).join("").slice(0, 5);
}

const STANDING: Record<MwCompletion["status"], number> = { disetujui: 0, perlu_ditinjau: 1, menunggu: 1, diperiksa: 1, dikirim: 1, ditolak: 2 };

/**
 * Misi kelompok: one proof stands for the whole kelompok. Per kelompok mission the best proof of
 * anyone in it counts (approved, then waiting, then turned down; the latest on a tie), and the sends
 * add up, since the limit is the kelompok's. `sentBy` names the groupmate when the proof is not the
 * person's own. Misi mandiri keep the person's own proof.
 */
export function withGroupProofs(
  own: readonly MwCompletion[],
  groupmates: readonly MwCompletion[],
  missions: readonly Pick<MwMission, "id" | "scope">[],
  viewerId: string,
  nameOf: (employeeId: string) => string,
): (MwCompletion & { sentBy: string | null })[] {
  const shared = new Set(missions.filter(mission => mission.scope === "kelompok").map(mission => mission.id));
  const out: (MwCompletion & { sentBy: string | null })[] = own.filter(row => !shared.has(row.missionId)).map(row => ({ ...row, sentBy: null }));
  for (const missionId of shared) {
    const rows = [...own, ...groupmates].filter(row => row.missionId === missionId);
    if (!rows.length) continue;
    const best = [...rows].sort((a, b) => STANDING[a.status] - STANDING[b.status] || b.createdAt.localeCompare(a.createdAt))[0];
    const attempts = rows.reduce((sum, row) => sum + (row.attempts ?? 1), 0);
    out.push({ ...best, attempts, sentBy: best.employeeId === viewerId ? null : nameOf(best.employeeId) });
  }
  return out;
}
