import "server-only";
import { createHmac } from "node:crypto";
import { after } from "next/server";
import { cache } from "react";
import { canReport, canSee } from "@/lib/main-wam/momen/access";
import { isReactionEmoji, parseReactions, type ReactionCount } from "@/lib/main-wam/momen/reactions";
import { encodeCursor, MOMEN_AREA_MIGRATION, REPORT_THRESHOLD, REPORTS_PER_10_MINUTES, type FeedMode, type CommentReportInput, type ReportInput } from "@/lib/main-wam/momen/filters";
import { UMUM, type FeedPhoto, type PhotoComment, type PhotoDetail, type Reactor, type FeedView, type SessionCount, type SessionFilter } from "@/lib/main-wam/momen/types";
import { PHOTO_AUDIENCES, PHOTO_STATUSES, type MainWamViewer, type MwPhoto } from "@/lib/main-wam/types";
import { mainWamPath } from "@/lib/routes";
import { rateLimitSecret, ServiceError } from "../../config";
import { databaseError } from "../../http";
import { createPrivilegedClient } from "../../supabase/admin";
import { mwFail, mwMissing, mwWaiting, type DbError } from "../errors";
import type { MainWamContext } from "../gate";
import { trySendMainWamNote } from "../notes";
import { demoFeed, demoSessionCounts } from "../demo-momen";
import { mainWamPeople, shownNames } from "../people";
import { allSessions, listGroups, sessionById } from "../read";
import { scheduleInteractionPoints } from "../poin";
import { shownCenterRow, shownPlaceRows } from "../peta/store";
import { photoPlace, type KnownPoint } from "@/lib/main-wam/momen/place";
import { knownPlacesNear } from "../misi/deteksi-store";
import { viewAddress } from "./storage";

/*
 * Momen's reads and small writes (area B) on top of migration 202611200201: the stack and the
 * gallery (one query a page: reactions, mine, seen and the total come with the photos), the session
 * counts, "seen", reactions and reports. Who may see what is decided in the database
 * (mw_photos_for) and, for one photo, by canSee; the person's kelompok always comes from the
 * server (the viewer), never from the request.
 */

const db = () => createPrivilegedClient();
const oneOf = <T extends string>(values: readonly T[], value: unknown, fallback: T): T => (values.includes(value as T) ? (value as T) : fallback);
/** Before migration 202611200201: a plain 503 for the person; the migration's name goes to the server log only (audit R13). */
const waiting = () => mwWaiting(MOMEN_AREA_MIGRATION);
/** The feed answers `reactions` from this migration on; before it the feed itself is "waiting" (audit R13: the name goes to the log only). */
const REACTIONS_MIGRATION = "202611210001_main_wam_reactions.sql";
const REACTORS_MIGRATION = "202611230001_main_wam_reactors.sql";
const TIMELINE_MIGRATION = "202612190001_main_wam_momen_timeline.sql";

export type FeedRow = {
  id: string; owner_id: string; audience: string; group_id: string | null; session_id: string | null; width: number; height: number;
  taken_at: string; visible_at: string; status: string; file_key: string; thumb_key: string | null; reactions: unknown; seen: boolean; total: number | string;
};

/**
 * The last three people who reacted to each of these photos (never the viewer: the screen adds them itself), for the
 * avatars on a photo. One narrow query for the page; any trouble (the reactions table not there yet) is an empty answer.
 */
async function reactorPreviews(ids: string[], viewerId: string): Promise<Map<string, string[]>> {
  const found = new Map<string, string[]>();
  try {
    const { data, error } = await db().from("mw_photo_reactions").select("photo_id,employee_id,created_at").in("photo_id", ids).neq("employee_id", viewerId)
      .order("created_at", { ascending: false }).limit(ids.length * 12);
    if (error) return found;
    for (const row of (data ?? []) as { photo_id: string; employee_id: string }[]) {
      const list = found.get(row.photo_id) ?? [];
      if (list.length < 3) { list.push(row.employee_id); found.set(row.photo_id, list); }
    }
  } catch { /* no avatars, the count still shows */ }
  return found;
}

/**
 * Optional caption and visible comment counts for a page of photos. Gracefully returns empty maps if
 * migration 202612190001 has not been applied yet.
 */
async function photoExtras(ids: string[]): Promise<{ captions: Map<string, string | null>; commentCounts: Map<string, number>; latest: Map<string, { employeeId: string; body: string; at: string }[]> }> {
  const captions = new Map<string, string | null>();
  const commentCounts = new Map<string, number>();
  const latest = new Map<string, { employeeId: string; body: string; at: string }[]>();
  try {
    const [capRes, comRes] = await Promise.all([
      db().from("mw_photos").select("id,caption").in("id", ids),
      db().from("mw_photo_comments").select("photo_id,employee_id,parent_id,body,created_at").in("photo_id", ids).eq("status", "tampil").order("created_at", { ascending: true }),
    ]);
    if (!capRes.error) {
      for (const row of (capRes.data ?? []) as { id: string; caption?: string | null }[]) {
        captions.set(row.id, row.caption ?? null);
      }
    }
    if (!comRes.error) {
      for (const row of (comRes.data ?? []) as { photo_id: string; employee_id?: string; parent_id?: string | null; body?: string; created_at?: string }[]) {
        commentCounts.set(row.photo_id, (commentCounts.get(row.photo_id) ?? 0) + 1);
        // The two latest top-level comments (rows come oldest first), for the Timeline card.
        if (!row.parent_id && row.employee_id && row.body) {
          const list = latest.get(row.photo_id) ?? [];
          list.push({ employeeId: row.employee_id, body: row.body, at: row.created_at ?? "" });
          latest.set(row.photo_id, list.slice(-2));
        }
      }
    }
  } catch { /* older schema or partial mock: fall back to empty extras */ }
  return { captions, commentCounts, latest };
}

/** Who is tagged in each photo of a page (not removed), oldest tag first. Any trouble is an empty answer. */
async function photoTags(ids: string[]): Promise<Map<string, string[]>> {
  const tags = new Map<string, string[]>();
  try {
    const { data, error } = await db().from("mw_photo_tags").select("photo_id,employee_id,created_at").in("photo_id", ids).is("removed_at", null).order("created_at", { ascending: true });
    if (error) return tags;
    for (const row of (data ?? []) as { photo_id: string; employee_id: string }[]) {
      const list = tags.get(row.photo_id) ?? [];
      if (!list.includes(row.employee_id)) list.push(row.employee_id);
      tags.set(row.photo_id, list);
    }
  } catch { /* older schema or partial mock: no tags */ }
  return tags;
}

/**
 * The owner's kelompok and the place name for a page of photos (owner's decision 23 Dec 2026): the session's place from
 * the agenda, else the nearest known point (the hotel, the map's places) within 300 m of the position kept with the photo.
 * The exact position never leaves the server. Any trouble is an empty answer (the photo shows without them).
 */
async function photoWhere(rows: FeedRow[]): Promise<{ groups: Map<string, string>; places: Map<string, string> }> {
  const groups = new Map<string, string>();
  const places = new Map<string, string>();
  try {
    const [groupRead, sessionRead, placeRows, center] = await Promise.all([
      listGroups().catch(() => ({ data: [] as { name: string; members: { employeeId: string }[] }[] })),
      allSessions().catch(() => ({ data: [] as { id: string; place: string }[] })),
      shownPlaceRows().catch(() => ({ data: [] })),
      shownCenterRow().catch(() => ({ data: null })),
    ]);
    for (const group of groupRead.data) for (const member of group.members) groups.set(member.employeeId, group.name);
    const sessionPlace = new Map(sessionRead.data.map(session => [session.id, session.place]));
    const points: KnownPoint[] = [];
    const c = center.data as Record<string, unknown> | null;
    if (c && typeof c.name === "string" && typeof c.lat === "number" && typeof c.lng === "number") points.push({ name: c.name, lat: c.lat, lng: c.lng });
    for (const raw of placeRows.data as Record<string, unknown>[]) {
      if (raw.active === false || typeof raw.name !== "string" || typeof raw.lat !== "number" || typeof raw.lng !== "number") continue;
      points.push({ name: raw.name, lat: raw.lat, lng: raw.lng });
    }
    // The session's place first; the rest get the nearest map point, worked out where the position is kept (deteksi-store).
    for (const row of rows) {
      const own = row.session_id ? photoPlace(sessionPlace.get(row.session_id), null, []) : null;
      if (own) places.set(row.id, own);
    }
    const rest = rows.filter(row => !places.has(row.id)).map(row => row.id);
    for (const [id, name] of await knownPlacesNear(rest, points).catch(() => new Map<string, string>())) places.set(id, name);
  } catch { /* shown without kelompok or place */ }
  return { groups, places };
}

/** Rows of the feed as the app shows them: nama panggilan, view addresses. */
export async function feedPhotos(rows: FeedRow[], context: MainWamContext, now = Date.now()): Promise<FeedPhoto[]> {
  if (!rows.length) return [];
  const ids = rows.map(row => row.id);
  const [people, previews, extras, where, tags] = await Promise.all([mainWamPeople(), reactorPreviews(ids, context.viewer.id), photoExtras(ids), photoWhere(rows), photoTags(ids)]);
  return Promise.all(rows.map(async row => {
    const person = people.get(row.owner_id);
    // The small copy keeps its address for the hour (the grid stays cached); the large one closes within 15 minutes (audit L5).
    const [kecil, besar] = await Promise.all([row.thumb_key ? viewAddress(row.thumb_key, "kecil", now) : viewAddress(row.file_key, "besar", now), viewAddress(row.file_key, "besar", now)]);
    return {
      id: row.id, owner: { id: row.owner_id, name: person?.name ?? "Rekan", photo: person?.photo ?? null, group: where.groups.get(row.owner_id) ?? null },
      place: where.places.get(row.id) ?? null,
      audience: oneOf(PHOTO_AUDIENCES, row.audience, "semua"), sessionId: row.session_id, width: row.width, height: row.height,
      takenAt: row.taken_at, visibleAt: row.visible_at, status: oneOf(PHOTO_STATUSES, row.status, "tampil"),
      reactions: parseReactions(row.reactions),
      reactors: (previews.get(row.id) ?? []).map(id => ({ id, name: people.get(id)?.name ?? "Rekan", photo: people.get(id)?.photo ?? null })),
      caption: extras.captions.get(row.id) ?? null,
      commentCount: extras.commentCounts.get(row.id) ?? 0,
      latestComments: (extras.latest.get(row.id) ?? []).map(entry => ({ name: people.get(entry.employeeId)?.name ?? "Rekan", body: entry.body })),
      tagged: (tags.get(row.id) ?? []).map(id => ({ id, name: people.get(id)?.name ?? "Rekan", photo: people.get(id)?.photo ?? null })),
      seen: !!row.seen, mine: row.owner_id === context.viewer.id, src: { kecil, besar },
    } satisfies FeedPhoto;
  }));
}

export type FeedQuery = {
  view: FeedView;
  session: SessionFilter;
  /** baru: the stack (only the photos the person has not seen yet, their own unseen one first); semua: everything in the view, newest first. */
  mode: FeedMode;
  /** `rest`: the cursor is still in the stack's own run (the person's own unseen photo, which comes first). */
  /** `legacyAt`: the same photo's visible_at, used only while migration 202612230001 (order by taken_at) has not run. */
  cursor?: { at: string; id: string; rest?: boolean; legacyAt?: string } | null;
  direction?: "older" | "older_incl" | "newer";
  limit: number;
};

type FeedPage = { items: FeedPhoto[]; next: string | null; total: number; migrated: boolean };
/** The rows of one page as the database answers them, or the answer itself where there are none to draw (before the migration, Mode demo). */
async function feedRows(context: MainWamContext, query: FeedQuery): Promise<{ rows: FeedRow[]; byTaken: boolean } | { page: FeedPage }> {
  const group = context.viewer.group?.id ?? null;
  const direction = query.direction ?? "older";
  // Owner, 23 Dec 2026: every list but the stack is ordered by when the photo was taken (mw_photo_feed_taken, migration
  // 202612230001); until it runs, the older function (visible_at order) answers.
  const args = (at: string | null) => ({
    p_viewer: context.viewer.id, p_group: group, p_view: query.view,
    p_session: query.session && query.session !== UMUM ? query.session : null, p_umum: query.session === UMUM, p_unseen: query.mode === "baru",
    p_cursor_at: at, p_cursor_id: query.cursor?.id ?? null, p_cursor_rest: query.cursor ? !!query.cursor.rest : null, p_direction: direction, p_limit: query.limit,
  });
  // Instan keeps the order it was shared in, in both modes.
  let byTaken = query.mode !== "baru" && query.view !== "instan";
  let answer = byTaken ? await db().rpc("mw_photo_feed_taken", args(query.cursor?.at ?? null)) : null;
  if (!answer || (answer.error && mwMissing(answer.error))) {
    byTaken = false;
    answer = await db().rpc("mw_photo_feed", args(query.cursor ? (query.cursor.legacyAt ?? query.cursor.at) : null));
  }
  const { data, error } = answer;
  // An older mw_photo_feed does not know the view Instan: it waits for migration 202612280020.
  const waits = mwMissing(error) || (query.view === "instan" && error?.message === "MW_FEED_VIEW");
  if (error) { if (waits) return { page: (await demoFeed(context, query)) ?? { items: [], next: null, total: 0, migrated: false } }; databaseError({ message: error.message ?? "", code: error.code }); }
  const rows = (data ?? []) as FeedRow[];
  // Mode demo: the sample photos while there is none (demo-momen.ts); null, and nothing changes, when the demo is off.
  if (!rows.length && !query.cursor) { const demo = await demoFeed(context, query); if (demo) return { page: demo }; }
  return { rows, byTaken };
}

/** One page of a view; empty with `migrated: false` before migration 202611200201. */
export async function listFeed(context: MainWamContext, query: FeedQuery): Promise<FeedPage> {
  const read = await feedRows(context, query);
  if ("page" in read) return read.page;
  const { rows, byTaken } = read;
  const items = await feedPhotos(rows, context);
  const last = rows.at(-1);
  const next = query.direction !== "newer" && last && rows.length >= query.limit ? encodeCursor(query.mode, byTaken ? last.taken_at : last.visible_at, last.id, last.owner_id === context.viewer.id) : null;
  return { items, next, total: Number(rows[0]?.total ?? 0), migrated: true };
}

/** "Saring sesi": photos per session of a view (null = Umum), only sessions that have any. */
export async function sessionCounts(context: MainWamContext, view: FeedView): Promise<SessionCount[] | null> {
  const group = context.viewer.group?.id ?? null;
  const { data, error } = await db().rpc("mw_photo_session_counts", { p_viewer: context.viewer.id, p_group: group, p_view: view });
  if (error) { if (mwMissing(error)) return await demoSessionCounts(context, view); databaseError({ message: error.message ?? "", code: error.code }); }
  const real = ((data ?? []) as { session_id: string | null; photos: number | string }[]).map(row => ({ sessionId: row.session_id, photos: Number(row.photos) || 0 })).filter(row => row.photos > 0);
  return real.length ? real : (await demoSessionCounts(context, view)) ?? real;
}

/* ── One photo ────────────────────────────────────────────────────────────────────────────────── */

export type PhotoRecord = MwPhoto & { /** An Instan, not a Timeline post (false before migration 202612280020). */ instan: boolean; fileKey: string; thumbKey: string | null; tileKey: string | null };
const RECORD_COLUMNS = "id,owner_id,audience,group_id,session_id,width,height,taken_at,created_at,visible_at,status,file_key,thumb_key,tile_key";

/** One photo with its files, any status; null when there is none. */
export async function photoRecord(id: string): Promise<PhotoRecord | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const read = (columns: string) => db().from("mw_photos").select(columns).eq("id", id).maybeSingle();
  let { data, error } = await read(`${RECORD_COLUMNS},instan`);
  if (error?.code === "42703") ({ data, error } = await read(RECORD_COLUMNS));
  if (error) { if (mwMissing(error)) throw waiting(); databaseError({ message: error.message ?? "", code: error.code }); }
  if (!data) return null;
  const row = data as unknown as Record<string, unknown>;
  return {
    id: String(row.id), instan: row.instan === true, ownerId: String(row.owner_id), audience: oneOf(PHOTO_AUDIENCES, row.audience, "semua"), groupId: (row.group_id as string | null) ?? null,
    sessionId: (row.session_id as string | null) ?? null, width: Number(row.width), height: Number(row.height), takenAt: String(row.taken_at), createdAt: String(row.created_at),
    visibleAt: String(row.visible_at), status: oneOf(PHOTO_STATUSES, row.status, "tampil"),
    fileKey: String(row.file_key), thumbKey: (row.thumb_key as string | null) ?? null, tileKey: (row.tile_key as string | null) ?? null,
  };
}

const notFound = () => new ServiceError(404, "Foto tidak ditemukan.");

/** A photo the person may see, or 404 (also when it exists but is not for them: nothing leaks). */
export async function visiblePhoto(viewer: MainWamViewer, id: string): Promise<PhotoRecord> {
  const photo = await photoRecord(id);
  if (!photo || !canSee(viewer, photo)) throw notFound();
  return photo;
}

/**
 * What the viewer needs of one photo (a Mozaik tile carries only its small picture): the name Momen shows on it, its
 * session and time. For a photo the person may see only (canSee, the same rule as the file and the reactions); anything
 * else is a 404, so nothing leaks about a hidden, reported or not-yet-shown photo.
 */
export async function photoDetail(viewer: MainWamViewer, id: string): Promise<PhotoDetail> {
  const photo = await visiblePhoto(viewer, id);
  const [people, session] = await Promise.all([mainWamPeople(), photo.sessionId ? sessionById(photo.sessionId).catch(() => null) : null]);
  return { id: photo.id, owner: { name: people.get(photo.ownerId)?.name ?? "Rekan" }, mine: photo.ownerId === viewer.id, sessionTitle: session?.title ?? null, takenAt: photo.takenAt };
}

/** Marks photos seen by the person (the stack's "baru"); unknown ids are ignored. */
export async function markSeen(viewer: MainWamViewer, ids: string[]): Promise<number> {
  const unique = [...new Set(ids.map(id => id.toLowerCase()))];
  const { data, error } = await db().from("mw_photos").select("id").in("id", unique);
  if (error) mwFail(error as DbError, MOMEN_AREA_MIGRATION);
  const known = (data ?? []).map(row => row.id as string);
  if (!known.length) return 0;
  const { error: seenError } = await db().from("mw_photo_seen").upsert(known.map(photo_id => ({ photo_id, employee_id: viewer.id })), { onConflict: "employee_id,photo_id", ignoreDuplicates: true });
  if (seenError) mwFail(seenError as DbError, MOMEN_AREA_MIGRATION);
  return known.length;
}

/**
 * Reacts to a photo with `emoji` (from the app's list: the route checked it), or takes the reaction back (null);
 * answers the photo's reactions now. The person must see the photo, and it is never their own (the database
 * checks both again: the kelompok comes from the server).
 */
export async function setReaction(viewer: MainWamViewer, id: string, emoji: string | null): Promise<{ reactions: ReactionCount[] }> {
  const photo = await visiblePhoto(viewer, id);
  if (emoji && photo.ownerId === viewer.id) throw new ServiceError(409, "Ini fotomu sendiri. Reaksi untuk foto rekan.");
  const { data, error } = await db().rpc("mw_photo_react", { p_photo: photo.id, p_viewer: viewer.id, p_group: viewer.group?.id ?? null, p_emoji: emoji });
  if (error) {
    if (error.message === "MW_PHOTO_NOT_FOUND") throw notFound();
    if (error.message === "MW_PHOTO_OWN") throw new ServiceError(409, "Ini fotomu sendiri. Reaksi untuk foto rekan.");
    mwFail(error as DbError, REACTIONS_MIGRATION);
  }
  scheduleInteractionPoints(viewer.id);
  return { reactions: parseReactions(data) };
}

/** The most people a list of who reacted holds (a photo has at most as many reactions as there are people at the event). */
const REACTORS_MAX = 600;
/**
 * Who reacted with what on a photo the person sees (the same 404 as every other single-photo call: hidden, in its
 * 5 seconds, not for them, unknown). The database checks it again; the names are the nama panggilan; the person's
 * own reaction is marked. Newest first.
 */
export async function photoReactors(viewer: MainWamViewer, id: string): Promise<{ reactors: Reactor[] }> {
  const photo = await visiblePhoto(viewer, id);
  const { data, error } = await db().rpc("mw_photo_reactors", { p_photo: photo.id, p_viewer: viewer.id });
  if (error) mwFail(error as DbError, REACTORS_MIGRATION);
  const people = await mainWamPeople();
  const reactors: Reactor[] = [];
  for (const row of (data ?? []) as { employee_id: string; emoji: string; created_at: string }[]) {
    if (!isReactionEmoji(row.emoji) || reactors.length >= REACTORS_MAX) continue;
    const person = people.get(row.employee_id);
    reactors.push({ person: { id: row.employee_id, name: person?.name ?? "Rekan", photo: person?.photo ?? null, department: person?.department ?? "" }, emoji: row.emoji, mine: row.employee_id === viewer.id, at: row.created_at });
  }
  return { reactors };
}

/** GET comments for a visible photo (empty list before migration 202612190001). */
export async function photoComments(viewer: MainWamViewer, photoId: string): Promise<{ comments: PhotoComment[] }> {
  const photo = await photoRecord(photoId);
  if (!photo || !canSee(viewer, photo)) throw notFound();
  const [{ data, error }, people] = await Promise.all([
    db().from("mw_photo_comments").select("id,photo_id,employee_id,parent_id,body,created_at").eq("photo_id", photo.id).eq("status", "tampil").order("created_at", { ascending: true }).limit(200),
    mainWamPeople(),
  ]);
  if (error) {
    if (mwMissing(error)) return { comments: [] };
    mwFail(error as DbError, TIMELINE_MIGRATION);
  }
  const rows = (data ?? []) as { id: string; photo_id: string; employee_id: string; parent_id: string | null; body: string; created_at: string }[];
  const byId = new Map(rows.map(row => [row.id, row]));
  const comments: PhotoComment[] = rows.map(row => {
    const author = people.get(row.employee_id);
    const parent = row.parent_id ? byId.get(row.parent_id) : null;
    const replyTo = parent ? people.get(parent.employee_id)?.name ?? "Rekan" : null;
    return {
      id: row.id,
      photoId: row.photo_id,
      author: { id: row.employee_id, name: author?.name ?? "Rekan", photo: author?.photo ?? null },
      body: row.body,
      createdAt: row.created_at,
      replyTo,
      mine: row.employee_id === viewer.id,
    };
  });
  return { comments };
}

/** POST a comment on a visible photo. Returns the saved comment and updated visible count. */
export async function addPhotoComment(
  viewer: MainWamViewer,
  photoId: string,
  input: { body: string; parentId?: string | null },
): Promise<{ comment: PhotoComment; count: number }> {
  const photo = await photoRecord(photoId);
  if (!photo || !canSee(viewer, photo)) throw notFound();
  if (photo.instan) throw new ServiceError(409, "Instan hanya untuk reaksi.");
  const body = input.body.trim();
  const { data, error } = await db().from("mw_photo_comments").insert({
    photo_id: photo.id,
    employee_id: viewer.id,
    parent_id: input.parentId ?? null,
    body,
    status: "tampil",
  }).select("id,photo_id,employee_id,parent_id,body,created_at").single();
  if (error) {
    if (mwMissing(error)) throw new ServiceError(503, "Komentar belum tersedia saat ini.");
    mwFail(error as DbError, TIMELINE_MIGRATION);
  }
  scheduleInteractionPoints(viewer.id);
  const [{ count }, people] = await Promise.all([
    db().from("mw_photo_comments").select("id", { count: "exact", head: true }).eq("photo_id", photo.id).eq("status", "tampil"),
    mainWamPeople(),
  ]);
  const row = data as { id: string; photo_id: string; employee_id: string; parent_id: string | null; body: string; created_at: string };
  const author = people.get(row.employee_id);
  return {
    comment: {
      id: row.id,
      photoId: row.photo_id,
      author: { id: row.employee_id, name: author?.name ?? viewer.name, photo: author?.photo ?? viewer.photo ?? null },
      body: row.body,
      createdAt: row.created_at,
      replyTo: null,
      mine: true,
    },
    count: count ?? 1,
  };
}

/** A limit per person (not per network: at the venue everyone shares one address). */
export async function personLimit(scope: string, personId: string, limit: number, windowSeconds = 600, message = "Terlalu sering dalam waktu singkat. Coba lagi beberapa menit lagi."): Promise<void> {
  const key = createHmac("sha256", rateLimitSecret()).update(`${scope}\0person\0${personId}`).digest("hex");
  const { data, error } = await db().rpc("consume_rate_limit", { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) databaseError(error);
  if (!data) throw new ServiceError(429, message);
}

/**
 * Laporkan foto (M04). The photo is hidden for the reporter at once; at the third reporter it is
 * hidden for everyone and goes to panitia (K08), and its owner is told (bell + phone, not in quiet
 * hours), without who reported it.
 */
export async function reportPhoto(context: MainWamContext, id: string, input: ReportInput): Promise<{ hiddenForMe: true }> {
  const { viewer } = context;
  const photo = await photoRecord(id);
  if (!photo || !canSee(viewer, photo)) throw notFound();
  if (!canReport(viewer, photo)) throw new ServiceError(409, "Ini fotomu sendiri. Hapus lewat Pilihan foto.");
  await personLimit("mw-foto-lapor", viewer.id, REPORTS_PER_10_MINUTES);
  const { data, error } = await db().rpc("mw_photo_report", { p_photo: photo.id, p_reporter: viewer.id, p_reason: input.reason, p_note: input.note, p_threshold: REPORT_THRESHOLD });
  if (error) {
    if (error.message === "MW_PHOTO_NOT_FOUND") throw notFound();
    if (error.message === "MW_PHOTO_OWN") throw new ServiceError(409, "Ini fotomu sendiri. Hapus lewat Pilihan foto.");
    if (error.code === "23514") throw new ServiceError(422, "Tulis catatan untuk alasan Lainnya.");
    mwFail(error as DbError, MOMEN_AREA_MIGRATION);
  }
  const result = ((data ?? []) as { hidden: boolean; owner_id: string }[])[0];
  if (result?.hidden) {
    const notify = () => trySendMainWamNote({
      kind: "momen", title: "Fotomu disembunyikan sementara", body: "Ada rekan yang melaporkan fotomu. Panitia akan meninjaunya.",
      to: { people: [result.owner_id], label: "Pemilik foto" }, link: mainWamPath.moments({ foto: photo.id }), by: null, photoHidden: true, tag: `foto-${photo.id}`,
    });
    try { after(notify); } catch { await notify(); }
  }
  return { hiddenForMe: true };
}

/**
 * Laporkan komentar: one report per person, for panitia's Moderasi Momen (K08). The comment stays until
 * panitia decide. Reporting it again changes nothing, so it does not bring back a comment panitia left up.
 */
export async function reportComment(viewer: MainWamViewer, photoId: string, commentId: string, input: CommentReportInput): Promise<void> {
  const photo = await photoRecord(photoId);
  if (!photo || !canSee(viewer, photo)) throw notFound();
  const gone = () => new ServiceError(404, "Komentar ini sudah tidak ada.");
  const { data, error } = await db().from("mw_photo_comments").select("employee_id").eq("id", commentId).eq("photo_id", photo.id).eq("status", "tampil").maybeSingle();
  if (error) mwFail(error as DbError, TIMELINE_MIGRATION);
  if (!data) throw gone();
  if ((data as { employee_id: string }).employee_id === viewer.id) throw new ServiceError(409, "Ini komentarmu sendiri.");
  await personLimit("mw-komentar-lapor", viewer.id, REPORTS_PER_10_MINUTES);
  const { error: saveError } = await db().from("mw_photo_comment_reports")
    .upsert({ comment_id: commentId, reporter_id: viewer.id, reason: input.reason }, { onConflict: "comment_id,reporter_id", ignoreDuplicates: true });
  if (saveError) {
    if (saveError.code === "23503") throw gone();
    mwFail(saveError as DbError, TIMELINE_MIGRATION);
  }
}

/** "Tampilkan lagi" for the reporter (the report stays for panitia). */
export async function unhideReported(viewer: MainWamViewer, id: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const { data, error } = await db().from("mw_photo_reports").update({ unhidden_at: new Date().toISOString() }).eq("photo_id", id).eq("reporter_id", viewer.id).select("photo_id");
  if (error) mwFail(error as DbError, MOMEN_AREA_MIGRATION);
  if (!data?.length) throw notFound();
}

/* ── For other screens (slots) ────────────────────────────────────────────────────────────────── */

/**
 * How many photos of others the person has not seen ("N foto baru"; never their own). From migration 202611240001; before it the
 * stack's own total (the old first run) answers, which never counted the person's own photos either.
 */
async function othersUnseen(context: MainWamContext, fallback: number): Promise<number> {
  const { data, error } = await db().rpc("mw_photo_unseen_count", { p_viewer: context.viewer.id, p_group: context.viewer.group?.id ?? null });
  if (error) return fallback;
  return Number(data) || 0;
}

/** A photo as Beranda's card draws it: the picture, whose it is, where and when. */
export type CardPhoto = Pick<FeedPhoto, "id" | "seen" | "mine" | "sessionId" | "visibleAt"> & { owner: { name: string }; src: { kecil: string | null } };
/** The same page as listFeed without what the card does not show: the captions, comments, tags, reactions and places are five reads more. */
async function cardFeed(context: MainWamContext, mode: FeedMode, limit: number): Promise<{ items: CardPhoto[]; total: number; migrated: boolean }> {
  const read = await feedRows(context, { view: "semua", session: null, mode, limit });
  if ("page" in read) return read.page;
  const { rows } = read;
  const names = rows.length ? await shownNames() : null;
  const items = await Promise.all(rows.map(async row => ({
    id: row.id, seen: !!row.seen, mine: row.owner_id === context.viewer.id, sessionId: row.session_id, visibleAt: row.visible_at,
    owner: { name: names?.get(row.owner_id) ?? "Rekan" },
    src: { kecil: await (row.thumb_key ? viewAddress(row.thumb_key, "kecil") : viewAddress(row.file_key, "besar")) },
  })));
  return { items, total: Number(rows[0]?.total ?? 0), migrated: true };
}

/** Beranda's card: how many photos of others are new to the person, and the latest three. */
export const newForMe = cache(async (context: MainWamContext): Promise<{ unseen: number; total: number; latest: CardPhoto[]; migrated: boolean }> => {
  // A few more than three: the person's own unseen photo leads the stack but is not "new" to them.
  const baru = await cardFeed(context, "baru", 6);
  if (!baru.migrated) return { unseen: 0, total: 0, latest: [], migrated: false };
  const others = baru.items.filter(item => !item.mine && !item.seen);
  // The count is the whole number; the page only shows the first few (and demo photos have no row to count).
  const unseen = others.length ? Math.max(others.length, await othersUnseen(context, others.length)) : 0;
  if (unseen > 0) return { unseen, total: unseen, latest: others.slice(0, 3), migrated: true };
  const all = await cardFeed(context, "semua", 3);
  return { unseen: 0, total: all.total, latest: all.items, migrated: true };
});

/** Detail sesi: how many photos for everyone a session has ("Foto sesi ini (24)"). */
export async function sessionPhotoCount(context: MainWamContext, sessionId: string): Promise<number> {
  const counts = await sessionCounts(context, "semua").catch(() => null);
  return counts?.find(count => count.sessionId === sessionId)?.photos ?? 0;
}
