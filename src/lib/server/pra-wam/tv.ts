import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { clockLabel, wibDate, wibInstant, wibTime } from "@/lib/pra-wam/appraisal";
import type { RoomUse } from "@/lib/pra-wam/sessions";
import { praWamSecret } from "@/lib/pra-wam/session-token";
import {
  inStrip, isTemplateKind, tvTitleShow, tvBirthdayCard, itemShows, looksLikeTvSlug, tvLayout, isVideoFile, sniffVideo, isAudioFile, sniffAudio, tvAudioKey, TV_BIRTHDAY_WISH, TV_BIRTHDAYS_MOST, birthdayDate, birthdayIsOn, TV_EVENT_PHOTOS, TV_MEETING_PHOTOS, takeoverOn, takeoverRuns, tvVideoKey, welcomeDesign, youtubeId, TV_WELCOME_GREETING, TV_WELCOMES_MOST, TV_DEFAULT_LOOK, TV_DEFAULT_SETTINGS, TV_IMAGE_PREFIX, tvImageKey, tvLimits, tvModes, tvQrPositions, weekOf,
  type TvAudioStart, type TvBirthdayCard, type TvBirthdayToday, type TvDay, type TvFeed, type TvItemKind, type TvItemSchedule, type TvLayout, type TvTitleShow, type TvNote, type TvPlayItem, type TvRoom, type TvSettings, type TvSlideStart, type TvTakeover, type TvTimelineEntry, type TvUpload, type TvVideoStart, type TvWelcome, type TvWelcomeDesign,
} from "@/lib/pra-wam/tv";
import { hashTvKey, looksLikeTvKey } from "@/lib/pra-wam/tv-key";
import { namelessNote } from "@/lib/name-slot";
import { abbreviateDepartment } from "@/lib/main-wam/misi/missions";
import { buildRank, type TvRank } from "@/lib/pra-wam/tv-rank";
import { callName } from "@/lib/pra-wam/call-name";
import { clampScale, clampShift, signSettings } from "@/lib/pra-wam/tv-sign";
import { timerExpired, tvTimerCorner, tvTimerStyle, type TvTimerCorner, type TvTimerPin, type TvTimerStyle } from "@/lib/pra-wam/tv-timer";
import { tvBirthdayPhotoApi, tvEventPhotoApi, tvMeetingPhotoApi, tvRankPhotoApi, tvVideoApi, tvAudioApi } from "@/lib/routes";
import { tvLeaderboard } from "../wellbeing/member";
import { MOM_CABINET_MIGRATION } from "@/lib/pra-wam/minutes-photos";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { isR2Configured, presignDownload, presignUpload, readObject, removeObjects, uploadedStart, verifyUpload } from "../r2";
import { createPrivilegedClient, createPublicClient } from "../supabase/admin";
import { readVisits } from "./tv-visits";
import { hostingWelcomes } from "../hosting/tv-welcome";
import { tvVisitPhotos, visitPhotoLargeKey } from "../hosting/gallery";
import { albumPhotoLargeKey, tvAlbumPhotos } from "../up/albums";
import { visitsOfDay } from "../hosting/visits";
import type { TvVisit } from "@/lib/pra-wam/tv-visits";
import type { WamLook } from "@/lib/pra-wam/theme";
import { listRooms } from "./appraisal";
import { roomUsesBetween, timelineItems } from "./sessions";
import { timelineCountdown, timelineMonths, type Countdown } from "@/lib/pra-wam/timeline";
import { readWamLook } from "./theme";

/*
 * TV Announcement (migration 202611100003): the office TVs, the pictures they play and the
 * settings, kept by Admin WAM. A TV has no sign-in; it is known by the key in its address, of
 * which only the sha256 is kept. Before the migration the admin page says so and every TV
 * address answers "not found".
 */

export const TV_MIGRATION = "202611100003_pw_tv.sql";
const missing = (error: { code?: string; message?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "") || /pw_tv/.test(error.message ?? "");
const waiting = () => new ServiceError(503, `TV Announcement menunggu migrasi ${TV_MIGRATION}.`);
function fail(error: { code?: string; message: string }): never {
  if (missing(error)) throw waiting();
  databaseError(error);
}

/** The short addresses (/tv/lobi) arrive with this one; before it TVs keep their long key address and none can be added. */
export const TV_SLUG_MIGRATION = "202611100004_pw_tv_slug.sql";
const noSlug = (error: { code?: string }) => ["42703", "PGRST204"].includes(error.code ?? "");
const waitingForSlug = () => new ServiceError(503, `Alamat pendek TV menunggu migrasi ${TV_SLUG_MIGRATION}.`);

type ScreenRow = { id: string; name: string; slug?: string | null; key_hint: string; last_seen_at: string | null; last_width: number | null; last_height: number | null; created_at: string };
type SlideRow = { id: string; image_key: string; title: string; seconds: number; sort_order: number; active: boolean };
const SCREEN_COLUMNS = "id,name,key_hint,last_seen_at,last_width,last_height,created_at";
const SLIDE_COLUMNS = "id,image_key,title,seconds,sort_order,active";

/** The playlist (one row per thing a TV plays) arrives with this one; before it TVs play the two calendars and the pictures. */
export const TV_ITEMS_MIGRATION = "202611100007_pw_tv_playlist.sql";
const noTable = (error: { code?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "");
const waitingForItems = () => new ServiceError(503, `Daftar tayangan menunggu migrasi ${TV_ITEMS_MIGRATION}.`);
type ItemRow = {
  id: string; kind: TvItemKind; title: string; body: string; slide_id: string | null; seconds: number; sort_order: number; active: boolean;
  show_from: string | null; show_until: string | null; time_from: string | null; time_until: string | null; screen_ids: string[] | null;
  /** How a welcome is drawn; absent before migration 202611100009. */
  design?: string | null;
  /** A birthday greeting's "call" and "date"; absent before migration 202611100012. */
  extra?: { call?: string; date?: string; cut?: boolean; card?: string; strip?: boolean; sound?: boolean; length?: number; title_show?: string; shift?: number; scale?: number; at?: string; pin?: boolean; corner?: string; audio?: string; audio_name?: string; style?: string; from?: string } | null;
};
/** Hitung mundur is a kind of row with this one; before it none can be added. */
export const TV_COUNTDOWN_MIGRATION = "202612150002_tv_hitung_mundur.sql";
/** A TV with a list of its own, and a countdown with a background picture, arrive with this one. */
export const TV_OWN_LIST_MIGRATION = "202612150003_tv_daftar_sendiri_latar_hitung.sql";
/** Birthday greetings arrive with this one; before it none can be added. */
export const TV_BIRTHDAY_MIGRATION = "202611100012_pw_tv_birthday.sql";
const waitingForBirthday = () => new ServiceError(503, `Ucapan ulang tahun menunggu migrasi ${TV_BIRTHDAY_MIGRATION}.`);
/** A welcome's design is picked per row with this one; before it every welcome is the Werkudara sign. */
export const TV_DESIGN_MIGRATION = "202611100009_pw_tv_design.sql";
/** A YouTube video is a kind of row with this one; before it none can be added. */
export const TV_VIDEO_MIGRATION = "202611100010_pw_tv_video.sql";
/** A TV can be told not to play videos with this one; before it every TV plays them. */
export const TV_PLAYS_VIDEO_MIGRATION = "202611100011_pw_tv_plays_video.sql";
const ITEM_COLUMNS = "id,kind,title,body,slide_id,seconds,sort_order,active,show_from,show_until,time_from,time_until,screen_ids";
/** The playlist in order, or null before its migration. */
async function readItems(): Promise<ItemRow[] | null> {
  const read = (columns: string) => createPrivilegedClient().from("pw_tv_items").select(columns).order("sort_order").order("created_at");
  let { data, error } = await read(`${ITEM_COLUMNS},design,extra`);
  // Before the birthday's migration, then before the design's: the same rows without those columns.
  if (error && noSlug(error)) ({ data, error } = await read(`${ITEM_COLUMNS},design`));
  if (error && noSlug(error)) ({ data, error } = await read(ITEM_COLUMNS));
  if (error) { if (noTable(error)) return null; databaseError(error); }
  return (data ?? []) as unknown as ItemRow[];
}
const scheduleOf = (row: ItemRow): TvItemSchedule => ({ showFrom: row.show_from, showUntil: row.show_until, timeFrom: row.time_from?.slice(0, 5) ?? null, timeUntil: row.time_until?.slice(0, 5) ?? null, screenIds: row.screen_ids ?? [] });

/**
 * Sambutan tamu and Tayangkan sekarang arrive with this one. Before it the playlist works as it
 * did: the two new kinds cannot be added, and nothing takes the TVs over.
 */
export const TV_WELCOME_MIGRATION = "202611100008_pw_tv_welcome.sql";
const waitingForWelcome = () => new ServiceError(503, `Sambutan tamu dan Tayangkan sekarang menunggu migrasi ${TV_WELCOME_MIGRATION}.`);

/** What takes the TVs over as it is kept (its time may be up), and whether its columns are there yet. */
async function readTakeover(): Promise<{ ready: boolean; takeover: TvTakeover | null }> {
  const { data, error } = await createPrivilegedClient().from("pw_tv_settings").select("now_item_id,now_until,now_screen_ids").eq("id", true).maybeSingle();
  if (error) return { ready: false, takeover: null };
  const row = data as { now_item_id: string | null; now_until: string | null; now_screen_ids: string[] | null } | null;
  return { ready: true, takeover: row?.now_item_id ? { itemId: row.now_item_id, until: row.now_until, screenIds: row.now_screen_ids ?? [] } : null };
}

/**
 * Today's office visits for the "sambutan" template: the committee's own visits from Hosting that are
 * on now (welcome, then thanks: server/hosting/tv-welcome.ts), then published Kunjungan Kantor whose day (WIB) is
 * today. Those are read as a guest would read them (the public client: published only), and only what the
 * visit's own public page opens with: its name, greeting, cover photo, hours and place.
 */
async function boardWelcomes(now: Date): Promise<TvWelcome[]> {
  const date = wibDate(now.toISOString());
  // The office's own visits first (Hosting, 8 Dec 2026: the committee's phone app), then the published Kunjungan Kantor pages.
  const hosted = hostingWelcomes(await visitsOfDay(date), now);
  const published = await publishedWelcomes(date);
  return [...hosted, ...published].slice(0, TV_WELCOMES_MOST);
}
async function publishedWelcomes(date: string): Promise<TvWelcome[]> {
  try {
    const { data, error } = await createPublicClient().from("event_documents").select("document").eq("status", "published").eq("document->>event_kind", "kunjungan").limit(300);
    if (error) return [];
    type Visit = { id?: string; title?: string; greeting?: string; starts_at?: string; ends_at?: string | null; venue_name?: string; hero?: { url?: string } };
    return (data ?? []).map(row => row.document as Visit)
      .filter(visit => !!visit?.id && !!visit.title?.trim() && !!visit.starts_at && !Number.isNaN(Date.parse(visit.starts_at)))
      .filter(visit => wibDate(visit.starts_at!) <= date && wibDate(visit.ends_at && !Number.isNaN(Date.parse(visit.ends_at)) ? visit.ends_at : visit.starts_at!) >= date)
      .sort((a, b) => Date.parse(a.starts_at!) - Date.parse(b.starts_at!))
      .slice(0, TV_WELCOMES_MOST)
      .map(visit => {
        const sameDay = !visit.ends_at || wibDate(visit.ends_at) === wibDate(visit.starts_at!);
        const start = wibDate(visit.starts_at!) === date ? clockLabel(wibTime(visit.starts_at!)) : "";
        const end = visit.ends_at && sameDay ? clockLabel(wibTime(visit.ends_at)) : "";
        return {
          id: visit.id!, name: visit.title!.trim(), greeting: visit.greeting?.trim() || `${TV_WELCOME_GREETING} di Werkudara`, note: "",
          hours: start && end && end !== start ? `${start}–${end} WIB` : start ? `${start} WIB` : "", place: visit.venue_name?.trim() ?? "", image: visit.hero?.url ?? "",
        };
      });
  } catch { return []; }
}

/* ---- Admin WAM ---------------------------------------------------------------------------------- */

/** `slug` is null for a TV made before the short addresses that has not been given one (it still plays at its key address). */
export type TvScreen = {
  id: string; name: string; slug: string | null; keyHint: string; lastSeenAt: string | null; width: number | null; height: number | null; createdAt: string;
  /** What the TV last said it was showing ("Kalender hari ini"); null before the playlist's migration or before it said. */
  lastItem: string | null;
  /** Whether this TV plays video rows (true before migration 202611100011). */
  playsVideo: boolean;
  /** How this TV is laid out ("penuh" before migration 202611120007). */
  layout?: TvLayout;
  /** Whether this TV may play sound (true before migration 202612030001). */
  sound?: boolean;
  /** Whether this TV plays only the rows that name it, not those for every TV (false before migration 202612150003). */
  ownList?: boolean;
};
/** A row of the playlist as the admin edits it. `slideId` is a picture's, for its thumbnail. */
export type TvAdminItem = TvItemSchedule & { id: string; kind: TvItemKind; title: string; body: string; seconds: number; active: boolean; slideId: string | null; design: TvWelcomeDesign;
  /** A birthday greeting's: what the greeting calls the person, and their birthday ("" before either is set). */
  call: string; date: string;
  /** A birthday row's card: the team's own (klasik) or the signage card (baru). */
  card?: TvBirthdayCard;
  /** A picture's: whether it runs in the photo row of a TV laid out in two rows. */
  strip?: boolean;
  /** A video row whose video is an uploaded file (its `body` is then the file's place in storage, not a YouTube id). */
  videoFile: boolean;
  /** A video's: whether it plays with its sound, and a file's length in seconds (null: not known, so the board for old TVs passes it over). */
  sound?: boolean; length?: number | null; titleShow?: TvTitleShow;
  /** A welcome's own setting (Edit lanjutan): the words up or down, and their size in per cent. */
  shift?: number; scale?: number;
  /** A countdown's: its target (ISO), whether it stays in a corner above every item instead of playing in the loop, and which corner. */
  at?: string; pin?: boolean; corner?: TvTimerCorner; style?: TvTimerStyle;
  /** A picture's sound file: its name (present only when the row has one). */
  audioName?: string };
export type TvAdminSlide = { id: string; title: string; seconds: number; active: boolean };
export type TvAdmin = {
  migrated: boolean; slugReady: boolean; lookReady: boolean; storageReady: boolean; now: string; screens: TvScreen[]; slides: TvAdminSlide[]; settings: TvSettings;
  /** The playlist in order; null before its migration (the calendars and the pictures then play as the settings say). */
  items: TvAdminItem[] | null;
  /** Whether Sambutan tamu and Tayangkan sekarang can be used (migration 202611100008). */
  welcomeReady: boolean;
  /** What takes the TVs over now; null when nothing does (or its time is up). */
  takeover: TvTakeover | null;
  /** The names of today's visits, for the Sambutan tamu row ("hari ini: …"). */
  welcomes: string[];
  /** Whether a TV can be told not to play videos (migration 202611100011). */
  videoReady: boolean;
  /** Whether a TV can be laid out in two rows (migration 202611120007 has run). */
  rowsReady?: boolean;
  /** Whether a TV can be kept silent (migration 202612030001 has run). */
  soundReady?: boolean;
  /** Whether a TV can have a list of its own, and a countdown a background picture (migration 202612150003 has run). */
  ownListReady?: boolean;
  /** The devices that opened a TV address in the last days, latest first; `visitsReady` is false before migration 202612030002. */
  visits?: TvVisit[]; visitsReady?: boolean;
};

/** The board's mode and QR code arrive with this one; before it the board is dark, without a QR code. */
export const TV_LOOK_MIGRATION = "202611100005_pw_tv_look.sql";
const LOOP_COLUMNS = "show_day,day_seconds,show_week,week_seconds";
type SettingsRow = { show_day: boolean; day_seconds: number; show_week: boolean; week_seconds: number; mode?: string; qr_show?: boolean; qr_url?: string; qr_label?: string; qr_position?: string };

/** The settings, and whether the look columns (mode, QR code) are there yet. */
async function readSettingsState(): Promise<{ settings: TvSettings; lookReady: boolean }> {
  const read = (columns: string) => createPrivilegedClient().from("pw_tv_settings").select(columns).eq("id", true).maybeSingle();
  let lookReady = true;
  let { data, error } = await read(`${LOOP_COLUMNS},mode,qr_show,qr_url,qr_label,qr_position`);
  if (error && noSlug(error)) { lookReady = false; ({ data, error } = await read(LOOP_COLUMNS)); }
  if (error) fail(error);
  const row = data as unknown as SettingsRow | null;
  if (!row) return { settings: TV_DEFAULT_SETTINGS, lookReady };
  return {
    lookReady,
    settings: {
      showDay: row.show_day, daySeconds: row.day_seconds, showWeek: row.show_week, weekSeconds: row.week_seconds,
      mode: (tvModes as readonly string[]).includes(row.mode ?? "") ? row.mode as TvSettings["mode"] : TV_DEFAULT_LOOK.mode,
      qrShow: row.qr_show ?? TV_DEFAULT_LOOK.qrShow, qrUrl: row.qr_url ?? "", qrLabel: row.qr_label ?? "",
      qrPosition: (tvQrPositions as readonly string[]).includes(row.qr_position ?? "") ? row.qr_position as TvSettings["qrPosition"] : TV_DEFAULT_LOOK.qrPosition,
    },
  };
}
const readSettings = async (): Promise<TvSettings> => (await readSettingsState()).settings;

async function readSlides(): Promise<SlideRow[]> {
  const { data, error } = await createPrivilegedClient().from("pw_tv_slides").select(SLIDE_COLUMNS).order("sort_order").order("created_at");
  if (error) fail(error);
  return (data ?? []) as SlideRow[];
}

/** Everything the admin page shows. `migrated: false` before the migration, with nothing listed. */
export async function tvAdmin(): Promise<TvAdmin> {
  const now = new Date().toISOString();
  const client = createPrivilegedClient();
  const read = (columns: string) => client.from("pw_tv_screens").select(columns).order("created_at");
  let slugReady = true;
  let { data, error } = await read(`${SCREEN_COLUMNS},slug`);
  // Before the short addresses: the same list without them.
  if (error && noSlug(error)) { slugReady = false; ({ data, error } = await read(SCREEN_COLUMNS)); }
  if (error) {
    if (missing(error)) return { migrated: false, slugReady: false, lookReady: false, storageReady: isR2Configured(), now, screens: [], slides: [], settings: TV_DEFAULT_SETTINGS, items: null, welcomeReady: false, takeover: null, welcomes: [], videoReady: false };
    databaseError(error);
  }
  const [slides, { settings, lookReady }, items, taking] = await Promise.all([readSlides(), readSettingsState(), readItems(), readTakeover()]);
  const welcomes = items?.some(item => item.kind === "sambutan") ? await boardWelcomes(new Date(now)) : [];
  // What each TV last showed: a column of the playlist's migration, so asked for only once that has run.
  const shown = new Map<string, string | null>();
  if (items) {
    const { data: last } = await client.from("pw_tv_screens").select("id,last_item");
    for (const row of (last ?? []) as { id: string; last_item: string | null }[]) shown.set(row.id, row.last_item);
  }
  // Which TVs pass over videos: a column of its own migration; every TV plays them before it.
  const { data: video, error: videoError } = await client.from("pw_tv_screens").select("id,plays_video");
  const silent = new Set(videoError ? [] : ((video ?? []) as { id: string; plays_video: boolean }[]).filter(row => row.plays_video === false).map(row => row.id));
  // How each TV is laid out: a column of its own migration; every TV is full screen before it.
  const [{ data: laid, error: layoutError }, fromMeeting] = await Promise.all([client.from("pw_tv_screens").select("id,layout"), meetingSlides()]);
  const layouts = new Map(layoutError ? [] : ((laid ?? []) as { id: string; layout: string }[]).map(row => [row.id, tvLayout(row.layout)]));
  // Which TVs are kept silent: a column of its own migration; every TV may play sound before it.
  const { data: heard, error: soundError } = await client.from("pw_tv_screens").select("id,sound");
  const quiet = new Set(soundError ? [] : ((heard ?? []) as { id: string; sound: boolean }[]).filter(row => row.sound === false).map(row => row.id));
  // Which TVs keep a list of their own: a column of its own migration; every TV follows the main list before it.
  const { data: owning, error: ownError } = await client.from("pw_tv_screens").select("id,own_list");
  const own = new Set(ownError ? [] : ((owning ?? []) as { id: string; own_list: boolean }[]).filter(row => row.own_list === true).map(row => row.id));
  const opened = await readVisits(new Date(now));
  return {
    items: items?.map(row => ({ id: row.id, kind: row.kind, title: row.title, body: row.body, seconds: row.seconds, active: row.active, slideId: row.slide_id, design: welcomeDesign(row.design), videoFile: row.kind === "video" && isVideoFile(row.body), ...(row.kind === "ultah" || row.kind === "ultah_karyawan" ? { card: tvBirthdayCard(row.extra?.card) } : {}), ...(row.kind === "video" ? { sound: row.extra?.sound === true, length: row.extra?.length ?? null, titleShow: tvTitleShow(row.extra?.title_show) } : {}), ...(row.kind === "sambutan" || row.kind === "tamu" ? { shift: clampShift(row.extra?.shift), scale: clampScale(row.extra?.scale) } : {}), ...(row.kind === "hitung_mundur" ? { at: row.extra?.at ?? "", pin: row.extra?.pin === true, corner: tvTimerCorner(row.extra?.corner), style: tvTimerStyle(row.extra?.style) } : {}), call: row.extra?.call ?? "", date: row.extra?.date ?? "", ...(row.kind === "gambar" ? { strip: inStrip({ kind: row.kind, strip: row.extra?.strip, fromMeeting: !!row.slide_id && fromMeeting.has(row.slide_id) }), ...(row.extra?.audio ? { audioName: row.extra.audio_name || "Suara" } : {}) } : {}), ...scheduleOf(row) })) ?? null,
    migrated: true, slugReady, lookReady, storageReady: isR2Configured(), now,
    videoReady: !videoError, rowsReady: !layoutError, soundReady: !soundError, ownListReady: !ownError, visits: opened.visits, visitsReady: opened.ready, welcomeReady: taking.ready, takeover: takeoverRuns(taking.takeover, Date.parse(now)) ? taking.takeover : null, welcomes: welcomes.map(visit => visit.name),
    screens: ((data ?? []) as unknown as ScreenRow[]).map(row => ({ id: row.id, name: row.name, slug: row.slug ?? null, keyHint: row.key_hint, lastSeenAt: row.last_seen_at, width: row.last_width, height: row.last_height, createdAt: row.created_at, lastItem: shown.get(row.id) ?? null, playsVideo: !silent.has(row.id), layout: layouts.get(row.id) ?? "penuh", sound: !quiet.has(row.id), ownList: own.has(row.id) })),
    slides: slides.map(row => ({ id: row.id, title: row.title, seconds: row.seconds, active: row.active })),
    settings,
  };
}

/** What a save of a TV's name or address ran into, in words: the address is taken, or its migration has not run. */
function screenSaveError(error: { code?: string; message: string }): never {
  if (noSlug(error)) throw waitingForSlug();
  if (error.code === "23505") throw new ServiceError(409, "Alamat ini sudah dipakai TV lain. Pilih alamat lain.", { slug: ["Sudah dipakai TV lain."] });
  fail(error);
}

/** A new TV at /tv/{slug}. The address is open: it is the admin's to pick and to share. */
export async function createScreen(name: string, slug: string): Promise<void> {
  const client = createPrivilegedClient();
  const { count, error: countError } = await client.from("pw_tv_screens").select("id", { count: "exact", head: true });
  if (countError) fail(countError);
  if ((count ?? 0) >= tvLimits.screens) throw new ServiceError(409, `Paling banyak ${tvLimits.screens} TV. Hapus TV yang sudah tidak dipakai dulu.`);
  // A new TV keeps a list of its own: it plays only what is picked for it. Before that migration: as before.
  let { error } = await client.from("pw_tv_screens").insert({ name, slug, own_list: true });
  if (error && noSlug(error)) ({ error } = await client.from("pw_tv_screens").insert({ name, slug }));
  if (error) screenSaveError(error);
}

/** A TV's name or address changed. A new address takes over at once; the old one stops working. */
export async function updateScreen(id: string, change: { name?: string; slug?: string; playsVideo?: boolean; layout?: TvLayout; sound?: boolean; ownList?: boolean }): Promise<void> {
  const row = { ...(change.name !== undefined ? { name: change.name } : {}), ...(change.slug !== undefined ? { slug: change.slug } : {}), ...(change.playsVideo !== undefined ? { plays_video: change.playsVideo } : {}), ...(change.layout !== undefined ? { layout: change.layout } : {}), ...(change.sound !== undefined ? { sound: change.sound } : {}), ...(change.ownList !== undefined ? { own_list: change.ownList } : {}) };
  const { data, error } = await createPrivilegedClient().from("pw_tv_screens").update(row).eq("id", id).select("id");
  if (error && noSlug(error) && change.ownList !== undefined) throw new ServiceError(503, `Daftar tayangan sendiri per TV menunggu migrasi ${TV_OWN_LIST_MIGRATION}.`);
  if (error && noSlug(error) && change.sound !== undefined) throw new ServiceError(503, `Pengaturan suara per TV menunggu migrasi ${TV_SOUND_MIGRATION}.`);
  if (error && noSlug(error) && change.layout !== undefined) throw new ServiceError(503, `Tata letak dua baris menunggu migrasi ${TV_ROWS_MIGRATION}.`);
  if (error && noSlug(error) && change.playsVideo !== undefined) throw new ServiceError(503, `Pengaturan video per TV menunggu migrasi ${TV_PLAYS_VIDEO_MIGRATION}.`);
  if (error) screenSaveError(error);
  invalidate();
  if (!data?.length) throw new ServiceError(404, "TV ini tidak ditemukan. Muat ulang halaman.");
}

/** Hapus TV: its address stops working at once. */
export async function deleteScreen(id: string): Promise<void> {
  const client = createPrivilegedClient();
  const { data, error } = await client.from("pw_tv_screens").delete().eq("id", id).select("id");
  if (error) fail(error);
  if (!data?.length) throw new ServiceError(404, "TV ini tidak ditemukan. Muat ulang halaman.");
  // A row that was for this TV among others goes on without it; one that was for this TV alone is switched off, not shown everywhere.
  const items = await readItems().catch(() => null);
  for (const row of items ?? []) {
    if (!(row.screen_ids ?? []).includes(id)) continue;
    const left = (row.screen_ids ?? []).filter(screen => screen !== id);
    await client.from("pw_tv_items").update(left.length ? { screen_ids: left } : { screen_ids: [], active: false }).eq("id", row.id);
  }
  invalidate();
}

/** Muat ulang TV: the TV loads its page afresh the next time it asks (within ten seconds, while it is on). */
export async function reloadScreen(id: string): Promise<void> {
  const { data, error } = await createPrivilegedClient().from("pw_tv_screens").update({ reload_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) { if (noSlug(error)) throw waitingForItems(); fail(error); }
  if (!data?.length) throw new ServiceError(404, "TV ini tidak ditemukan. Muat ulang halaman.");
}

/* ---- The playlist ------------------------------------------------------------------------------- */

const itemsOrWait = async (): Promise<ItemRow[]> => (await readItems()) ?? (() => { throw waitingForItems(); })();
const nextOrder = (items: readonly ItemRow[]) => Math.max(0, ...items.map(item => item.sort_order)) + 1;

/** A template (one of each) or a text joins the playlist, last. Pictures join through their upload. */
export async function createItem(input: { kind: Exclude<TvItemKind, "gambar">; title: string; body: string; call?: string; date?: string | null; shift?: number; scale?: number; at?: string; minutes?: number; pin?: boolean; corner?: TvTimerCorner; style?: TvTimerStyle }, now = new Date()): Promise<void> {
  const items = await itemsOrWait();
  if (isTemplateKind(input.kind) && items.some(item => item.kind === input.kind)) throw new ServiceError(409, "Template ini sudah ada di daftar tayangan.");
  if (items.length >= 200) throw new ServiceError(409, "Daftar tayangan sudah penuh. Hapus yang tidak dipakai dulu.");
  const typed = input.kind === "teks" || input.kind === "tamu";
  if (input.kind === "ultah") {
    // A birthday greeting shows on the birthday itself (this year's), unless the admin sets other days in Atur.
    const on = input.date ? `${wibDate(new Date().toISOString()).slice(0, 4)}${input.date.slice(4)}` : null;
    const { error } = await createPrivilegedClient().from("pw_tv_items").insert({
      kind: "ultah", title: input.title, body: input.body || TV_BIRTHDAY_WISH, extra: { call: input.call ?? "", date: input.date ?? "" },
      show_from: on, show_until: on, seconds: 20, sort_order: nextOrder(items),
    });
    if (error) { if (error.code === "23514" || noSlug(error)) throw waitingForBirthday(); databaseError(error); }
    invalidate();
    return;
  }
  if (input.kind === "hitung_mundur") {
    // A timer ("N menit lagi") becomes one instant here, the moment it is saved; a clock time was already one.
    const at = input.at ? new Date(input.at).toISOString() : new Date(now.getTime() + (input.minutes ?? 0) * 60_000).toISOString();
    if (Date.parse(at) <= now.getTime()) throw new ServiceError(422, "Waktu tujuannya sudah lewat. Pilih waktu yang belum tiba.", { at: ["Sudah lewat."] });
    const { error } = await createPrivilegedClient().from("pw_tv_items").insert({
      kind: "hitung_mundur", title: input.title, body: input.body, seconds: 20, sort_order: nextOrder(items),
      // When it was set: the hourglass and the clock draw the share of the time left from here.
      extra: { at, from: now.toISOString(), ...(input.pin ? { pin: true, corner: tvTimerCorner(input.corner) } : {}), ...(input.style && input.style !== "digital" ? { style: input.style } : {}) },
    });
    if (error) { if (error.code === "23514") throw new ServiceError(503, `Hitung mundur menunggu migrasi ${TV_COUNTDOWN_MIGRATION}.`); databaseError(error); }
    invalidate();
    return;
  }
  if (input.kind === "video") {
    // A video's row keeps the video's id, not the address that was pasted.
    const id = youtubeId(input.body);
    if (!id) throw new ServiceError(422, "Alamat video YouTube tidak dikenali.", { body: ["Tempel alamat video YouTube."] });
    const { error } = await createPrivilegedClient().from("pw_tv_items").insert({ kind: "video", title: input.title, body: id, seconds: 15, sort_order: nextOrder(items) });
    if (error) { if (error.code === "23514") throw new ServiceError(503, `Video YouTube menunggu migrasi ${TV_VIDEO_MIGRATION}.`); databaseError(error); }
    invalidate();
    return;
  }
  const { error } = await createPrivilegedClient().from("pw_tv_items")
    .insert({ kind: input.kind, title: typed ? input.title : "", body: typed ? input.body : "", ...(input.kind === "tamu" && Object.keys(signSettings(input)).length ? { extra: signSettings(input) } : {}), seconds: input.kind === "teks" ? 10 : input.kind === "foto_meeting" || input.kind === "foto_acara" ? 8 : input.kind === "peringkat" ? 30 : typed || input.kind === "sambutan" ? 15 : 20, sort_order: nextOrder(items) });
  // The two welcome kinds, and Foto meeting, are not allowed by the table before their migrations.
  if (error) {
    if (error.code === "23514") throw input.kind === "foto_meeting" ? new ServiceError(503, `Foto meeting menunggu migrasi ${MOM_CABINET_MIGRATION}.`)
      : input.kind === "foto_acara" ? new ServiceError(503, `Foto acara menunggu migrasi ${TV_EVENT_PHOTO_MIGRATION}.`)
      : input.kind === "peringkat" ? new ServiceError(503, `Peringkat WLM menunggu migrasi ${TV_RANK_MIGRATION}.`) : waitingForWelcome();
    databaseError(error);
  }
  invalidate();
}

/**
 * Tayangkan sekarang: one row takes the TVs over, for `minutes` or until stopped (null), on every
 * TV or on those named. A new one replaces the one that runs.
 */
export async function startTakeover(input: { itemId: string; minutes: number | null; screenIds: string[] }, now = new Date()): Promise<void> {
  const items = await itemsOrWait();
  if (!items.some(item => item.id === input.itemId)) throw new ServiceError(404, "Tayangan ini tidak ditemukan. Muat ulang halaman.");
  const { error } = await createPrivilegedClient().from("pw_tv_settings").upsert({
    id: true, now_item_id: input.itemId, now_screen_ids: input.screenIds,
    now_until: input.minutes == null ? null : new Date(now.getTime() + input.minutes * 60_000).toISOString(),
  });
  if (error) { if (noSlug(error)) throw waitingForWelcome(); fail(error); }
  invalidate();
}

/** WLM's race is a kind of row with this one; before it none can be added. */
export const TV_RANK_MIGRATION = "202612060003_pw_tv_rank.sql";
export const TV_EVENT_PHOTO_MIGRATION = "202612080003_tv_foto_acara.sql";

/** A TV can be laid out in two rows (the playlist on top, a row of running photos below) with this one; before it every TV is full screen. */
export const TV_ROWS_MIGRATION = "202611120007_pw_tv_rows.sql";
/** A TV can be kept silent with this one; before it every TV may play a video's sound. */
export const TV_SOUND_MIGRATION = "202612030001_pw_tv_sound.sql";
/** The pictures that came from a meeting photo (Arsip MoM → Masukkan ke TV); none before migration 202611120006. */
async function meetingSlides(): Promise<Set<string>> {
  const { data, error } = await createPrivilegedClient().from("pw_tv_slides").select("id").not("mom_photo_id", "is", null);
  return new Set(error ? [] : (data ?? []).map(row => row.id as string));
}

/** Hentikan: the TVs go back to the playlist the next time they ask. */
export async function stopTakeover(): Promise<void> {
  const { error } = await createPrivilegedClient().from("pw_tv_settings").update({ now_item_id: null, now_until: null, now_screen_ids: [] }).eq("id", true);
  if (error) { if (noSlug(error)) throw waitingForWelcome(); fail(error); }
  invalidate();
}

export type ItemChange = Partial<{ title: string; body: string; seconds: number; active: boolean; showFrom: string | null; showUntil: string | null; timeFrom: string | null; timeUntil: string | null; screenIds: string[]; design: TvWelcomeDesign; call: string; date: string | null; strip: boolean; sound: boolean; length: number | null; titleShow: TvTitleShow; shift: number; scale: number; card: TvBirthdayCard; at: string; pin: boolean; corner: TvTimerCorner; removeAudio: true; style: TvTimerStyle; removeBackground: true }>;
export async function updateItem(id: string, change: ItemChange): Promise<void> {
  const row: Record<string, unknown> = {};
  let oldAudio: string | null = null;
  if (change.title !== undefined) row.title = change.title;
  if (change.body !== undefined) row.body = change.body;
  if (change.seconds !== undefined) row.seconds = change.seconds;
  if (change.active !== undefined) row.active = change.active;
  if (change.showFrom !== undefined) row.show_from = change.showFrom;
  if (change.showUntil !== undefined) row.show_until = change.showUntil;
  if (change.timeFrom !== undefined) row.time_from = change.timeFrom;
  if (change.timeUntil !== undefined) row.time_until = change.timeUntil;
  if (change.screenIds !== undefined) row.screen_ids = change.screenIds;
  if (change.design !== undefined) row.design = change.design;
  // A birthday's "call" and "date" are kept together: the page sends both when either changes.
  if (change.call !== undefined || change.date !== undefined) {
    // Whether its photo is a cut-out stays as the upload left it.
    const { data: now } = await createPrivilegedClient().from("pw_tv_items").select("extra").eq("id", id).maybeSingle();
    row.extra = { ...((now?.extra as Record<string, unknown> | null) ?? {}), call: change.call ?? "", date: change.date ?? "", cut: (now?.extra as { cut?: boolean } | null)?.cut === true };
  }
  // A picture's place on a TV in two rows, and a video's sound and length, are kept with whatever else the row remembers.
  if (change.strip !== undefined || change.sound !== undefined || change.length !== undefined || change.titleShow !== undefined || change.shift !== undefined || change.scale !== undefined || change.card !== undefined || change.at !== undefined || change.pin !== undefined || change.corner !== undefined || change.removeAudio !== undefined || change.style !== undefined) {
    const { data: now, error: unread } = await createPrivilegedClient().from("pw_tv_items").select("extra").eq("id", id).maybeSingle();
    if (unread && noSlug(unread)) throw new ServiceError(503, `Pilihan ini menunggu migrasi ${TV_BIRTHDAY_MIGRATION}.`);
    // What the call and date above just wrote is the base, so a card chosen in the same save does not undo it.
    const kept: Record<string, unknown> = { ...((row.extra as Record<string, unknown> | undefined) ?? (now?.extra as Record<string, unknown> | null) ?? {}) };
    if (change.card !== undefined) { if (change.card === "baru") kept.card = "baru"; else delete kept.card; }
    if (change.strip !== undefined) kept.strip = change.strip;
    // A countdown's target, and whether it stays in a corner (and which): kept only while it is not the loop's own.
    // A new target starts a new count: the hourglass and the clock draw the share left from now.
    if (change.at !== undefined) { kept.at = new Date(change.at).toISOString(); kept.from = new Date().toISOString(); }
    if (change.style !== undefined) { if (change.style === "digital") delete kept.style; else kept.style = change.style; }
    if (change.pin !== undefined) { if (change.pin) kept.pin = true; else { delete kept.pin; delete kept.corner; } }
    if (change.corner !== undefined && (change.pin ?? kept.pin === true)) kept.corner = change.corner;
    if (change.sound !== undefined) kept.sound = change.sound;
    if (change.titleShow !== undefined) kept.title_show = change.titleShow;
    // A welcome's own setting: kept only while it is not the layout's own (0 and 100).
    if (change.shift !== undefined) { if (clampShift(change.shift) === 0) delete kept.shift; else kept.shift = clampShift(change.shift); }
    if (change.scale !== undefined) { if (clampScale(change.scale) === 100) delete kept.scale; else kept.scale = clampScale(change.scale); }
    if (change.length === null) delete kept.length; else if (change.length !== undefined) kept.length = change.length;
    // A picture's sound taken away: its file leaves storage once the row is saved.
    if (change.removeAudio) { oldAudio = typeof kept.audio === "string" ? kept.audio : null; delete kept.audio; delete kept.audio_name; }
    row.extra = kept;
  }
  let { data, error } = await createPrivilegedClient().from("pw_tv_items").update(row).eq("id", id).select("id");
  // Before the design's migration: everything else is saved, and a design other than the only one there is waits for it.
  if (error && noSlug(error) && change.design !== undefined) {
    delete row.design;
    if (Object.keys(row).length) ({ data, error } = await createPrivilegedClient().from("pw_tv_items").update(row).eq("id", id).select("id"));
    else ({ data, error } = await createPrivilegedClient().from("pw_tv_items").select("id").eq("id", id));
    if (!error && change.design !== welcomeDesign(null)) { invalidate(); throw new ServiceError(503, `Pilihan desain sambutan menunggu migrasi ${TV_DESIGN_MIGRATION}. Perubahan lain sudah tersimpan.`); }
  }
  if (error) {
    if (noTable(error)) throw waitingForItems();
    if (error.code === "23514") throw new ServiceError(422, "Tanggal akhir tidak boleh sebelum tanggal mulai.", { showUntil: ["Sebelum tanggal mulai."] });
    databaseError(error);
  }
  if (!data?.length) throw new ServiceError(404, "Tayangan ini tidak ditemukan. Muat ulang halaman.");
  if (oldAudio && isR2Configured()) await removeObjects([oldAudio]).catch(() => undefined);
  if (change.removeBackground) await dropBackground(id);
  invalidate();
}

/**
 * A countdown's background picture taken away. The row lets go of the picture first: a picture takes its
 * row with it when it is deleted, and this row stays.
 */
async function dropBackground(id: string): Promise<void> {
  const client = createPrivilegedClient();
  const { data, error } = await client.from("pw_tv_items").select("kind,slide_id").eq("id", id).maybeSingle();
  if (error) databaseError(error);
  if (!data || data.kind !== "hitung_mundur" || !data.slide_id) return;
  const { error: letGo } = await client.from("pw_tv_items").update({ slide_id: null }).eq("id", id);
  if (letGo) databaseError(letGo);
  const { data: old } = await client.from("pw_tv_slides").delete().eq("id", data.slide_id).select("image_key");
  if (isR2Configured()) await removeObjects((old ?? []).map(slide => slide.image_key as string)).catch(() => undefined);
}

/** A row leaves the playlist; a picture's row takes its picture with it (out of storage too). */
export async function deleteItem(id: string): Promise<void> {
  const client = createPrivilegedClient();
  const { data, error } = await client.from("pw_tv_items").select("id,slide_id,kind,body").eq("id", id).maybeSingle();
  if (error) { if (noTable(error)) throw waitingForItems(); databaseError(error); }
  if (!data) throw new ServiceError(404, "Tayangan ini tidak ditemukan. Muat ulang halaman.");
  // A picture's sound file goes out of storage with its row (read apart: the column is of the earlier migration).
  const { data: more } = await client.from("pw_tv_items").select("extra").eq("id", id).maybeSingle();
  const sound = (more?.extra as { audio?: string } | null)?.audio;
  const dropSound = async () => { if (sound && isAudioFile(sound) && isR2Configured()) await removeObjects([sound]).catch(() => undefined); };
  if (data.slide_id) { await deleteSlide(data.slide_id); await dropSound(); return; }
  const { error: deleteError } = await client.from("pw_tv_items").delete().eq("id", id);
  if (deleteError) databaseError(deleteError);
  // A video file goes out of storage with its row.
  if (data.kind === "video" && isVideoFile(data.body as string) && isR2Configured()) await removeObjects([data.body as string]).catch(() => undefined);
  await dropSound();
  invalidate();
}

/** Several rows at once: hidden or shown again in one update, or deleted one by one (a picture takes its file with it). */
export async function bulkItems(action: "hapus" | "sembunyikan" | "tayangkan", ids: readonly string[]): Promise<number> {
  const unique = [...new Set(ids)];
  if (action !== "hapus") {
    const { data, error } = await createPrivilegedClient().from("pw_tv_items").update({ active: action === "tayangkan" }).in("id", unique).select("id");
    if (error) { if (noTable(error)) throw waitingForItems(); databaseError(error); }
    invalidate();
    return data?.length ?? 0;
  }
  let done = 0;
  for (const id of unique) {
    try { await deleteItem(id); done += 1; }
    catch (error) { if (!(error instanceof ServiceError && error.status === 404)) { invalidate(); throw error; } }
  }
  return done;
}

/** The playlist in a new order: every row must be named once. */
export async function orderItems(ids: readonly string[]): Promise<void> {
  const items = await itemsOrWait();
  if (new Set(ids).size !== ids.length || ids.length !== items.length || items.some(item => !ids.includes(item.id))) {
    throw new ServiceError(409, "Daftar tayangan sudah berubah. Muat ulang halaman, lalu urutkan lagi.");
  }
  const client = createPrivilegedClient();
  const results = await Promise.all(ids.map((id, index) => client.from("pw_tv_items").update({ sort_order: index + 1 }).eq("id", id)));
  const failed = results.find(result => result.error);
  if (failed?.error) databaseError(failed.error);
  invalidate();
}

export async function saveSettings(settings: TvSettings): Promise<void> {
  const client = createPrivilegedClient();
  const loop = { id: true, show_day: settings.showDay, day_seconds: settings.daySeconds, show_week: settings.showWeek, week_seconds: settings.weekSeconds, updated_at: new Date().toISOString() };
  const { error } = await client.from("pw_tv_settings")
    .upsert({ ...loop, mode: settings.mode, qr_show: settings.qrShow, qr_url: settings.qrUrl, qr_label: settings.qrLabel, qr_position: settings.qrPosition });
  if (error && noSlug(error)) {
    // Before the look migration: the calendars are still saved; the mode and the QR code wait for it.
    const { error: loopError } = await client.from("pw_tv_settings").upsert(loop);
    if (loopError) fail(loopError);
    invalidate();
    const look = { mode: settings.mode, qrShow: settings.qrShow, qrUrl: settings.qrUrl, qrLabel: settings.qrLabel, qrPosition: settings.qrPosition };
    if (JSON.stringify(look) !== JSON.stringify(TV_DEFAULT_LOOK)) throw new ServiceError(503, `Tema dan QR menunggu migrasi ${TV_LOOK_MIGRATION}. Pengaturan kalender sudah tersimpan.`);
    return;
  }
  if (error) fail(error);
  invalidate();
}

/* ---- Pictures, in two steps like the card catalog's ---------------------------------------------- */

const TOKEN_SECONDS = 15 * 60;
const notReady = () => new ServiceError(503, "Penyimpanan gambar belum disiapkan. Isi R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, dan R2_BUCKET.");

function signature(key: string, input: TvSlideStart, expires: number): string {
  const secret = praWamSecret();
  if (!secret) throw new ServiceError(503, "Login Pra WAM belum disiapkan.");
  return createHmac("sha256", secret).update(`tv\0${key}\0${input.size}\0${input.mime}\0${expires}`).digest("hex");
}

export function tvTokenMatches(token: string, key: string, input: TvSlideStart, now = Date.now()): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(signature(key, input, expires), "hex"));
}

async function slideCount(): Promise<number> {
  const { count, error } = await createPrivilegedClient().from("pw_tv_slides").select("id", { count: "exact", head: true });
  if (error) fail(error);
  return count ?? 0;
}
const full = () => new ServiceError(409, `Paling banyak ${tvLimits.slides} gambar. Hapus yang sudah tidak dipakai dulu.`);

/** Step one: where to put the picture, and a token to confirm it with. */
export async function startSlideUpload(input: TvSlideStart): Promise<{ key: string; uploadUrl: string; token: string }> {
  if (!isR2Configured()) throw notReady();
  if (await slideCount() >= tvLimits.slides) throw full();
  const key = tvImageKey(randomUUID(), input.mime);
  const expires = Math.floor(Date.now() / 1000) + TOKEN_SECONDS;
  return { key, uploadUrl: await presignUpload(key, input.mime, input.size), token: `${expires}.${signature(key, input, expires)}` };
}

/** Step two: the picture is there with the agreed size and is WebP, PNG or JPEG; then it joins the loop, last. */
export async function confirmSlideUpload(input: TvSlideStart & { key: string; token: string; title: string; itemId?: string; cut?: boolean }): Promise<void> {
  if (!isR2Configured()) throw notReady();
  if (!input.key.startsWith(TV_IMAGE_PREFIX) || !tvTokenMatches(input.token, input.key, input)) throw new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
  const discard = () => removeObjects([input.key]).catch(() => undefined);
  try { await verifyUpload(input.key, input.size, ["webp", "png", "jpeg"]); } catch (error) { await discard(); throw error; }
  try {
    const slides = await readSlides();
    if (slides.length >= tvLimits.slides) throw full();
    const client = createPrivilegedClient();
    const { data: made, error } = await client.from("pw_tv_slides")
      .insert({ image_key: input.key, title: input.title, sort_order: Math.max(0, ...slides.map(slide => slide.sort_order)) + 1 }).select("id").single();
    if (error) fail(error);
    const items = await readItems();
    if (input.itemId) {
      // A birthday greeting's photo, or a countdown's background: the picture belongs to that row, in place of the one it had.
      const row = items?.find(item => item.id === input.itemId && (item.kind === "ultah" || item.kind === "hitung_mundur"));
      if (!row) { await client.from("pw_tv_slides").delete().eq("id", made.id); throw new ServiceError(404, "Tayangan ini tidak ditemukan. Muat ulang halaman."); }
      const { error: linkError } = await client.from("pw_tv_items").update({ slide_id: made.id, ...(row.kind === "ultah" ? { extra: { ...(row.extra ?? {}), cut: input.cut === true } } : {}) }).eq("id", row.id);
      if (linkError) {
        await client.from("pw_tv_slides").delete().eq("id", made.id);
        // A countdown before the migration that lets it have a picture.
        if (linkError.code === "23514") throw new ServiceError(503, `Gambar latar hitung mundur menunggu migrasi ${TV_OWN_LIST_MIGRATION}.`);
        databaseError(linkError);
      }
      // The old photo goes only now that no row points at it (a picture takes its row with it).
      if (row.slide_id) {
        const { data: old } = await client.from("pw_tv_slides").delete().eq("id", row.slide_id).select("image_key");
        await removeObjects((old ?? []).map(slide => slide.image_key as string)).catch(() => undefined);
      }
    }
    // With the playlist: the picture is a row of it, last (before its migration the pictures' own order is the loop).
    else if (items) {
      const { error: itemError } = await client.from("pw_tv_items").insert({ kind: "gambar", slide_id: made.id, title: input.title, seconds: 8, sort_order: nextOrder(items) });
      if (itemError) { await client.from("pw_tv_slides").delete().eq("id", made.id); databaseError(itemError); }
    }
  } catch (error) { await discard(); throw error; }
  invalidate();
}

/**
 * A picture made from a meeting photo (Admin WAM → Arsip MoM → Tampilkan di TV, migration
 * 202611120006): its copy is already in the TV's storage under `key`. It joins the playlist last,
 * shown, and remembers the photo it came from.
 */
export async function addMeetingPicture(key: string, title: string, momPhotoId: string): Promise<void> {
  if (!key.startsWith(TV_IMAGE_PREFIX)) throw new ServiceError(400, "Gambar TV tidak dikenali.");
  const slides = await readSlides();
  if (slides.length >= tvLimits.slides) throw full();
  const client = createPrivilegedClient();
  const { data: made, error } = await client.from("pw_tv_slides")
    .insert({ image_key: key, title, mom_photo_id: momPhotoId, sort_order: Math.max(0, ...slides.map(slide => slide.sort_order)) + 1 }).select("id").single();
  if (error) fail(error);
  const items = await readItems();
  if (items) {
    const { error: itemError } = await client.from("pw_tv_items").insert({ kind: "gambar", slide_id: made.id, title, seconds: 8, sort_order: nextOrder(items) });
    if (itemError) { await client.from("pw_tv_slides").delete().eq("id", made.id); databaseError(itemError); }
  }
  invalidate();
}

/* ---- Video files, in two steps like the pictures -------------------------------------------------- */

function videoSignature(key: string, input: TvVideoStart, expires: number): string {
  const secret = praWamSecret();
  if (!secret) throw new ServiceError(503, "Login Pra WAM belum disiapkan.");
  return createHmac("sha256", secret).update(`tv-video\0${key}\0${input.size}\0${input.mime}\0${expires}`).digest("hex");
}
function videoTokenMatches(token: string, key: string, input: TvVideoStart, now = Date.now()): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(videoSignature(key, input, expires), "hex"));
}
/** A large file takes a while to send: the token to confirm it with lasts two hours. */
const VIDEO_TOKEN_SECONDS = 2 * 3600;

/** Step one: where to put the video file, and a token to confirm it with. */
export async function startVideoUpload(input: TvVideoStart): Promise<{ key: string; uploadUrl: string; token: string }> {
  if (!isR2Configured()) throw notReady();
  const items = await itemsOrWait();
  if (items.length >= 200) throw new ServiceError(409, "Daftar tayangan sudah penuh. Hapus yang tidak dipakai dulu.");
  const key = tvVideoKey(randomUUID(), input.mime);
  const expires = Math.floor(Date.now() / 1000) + VIDEO_TOKEN_SECONDS;
  return { key, uploadUrl: await presignUpload(key, input.mime, input.size), token: `${expires}.${videoSignature(key, input, expires)}` };
}

/** Step two: the file is there with the agreed size and is an MP4 or a WebM; then it joins the playlist, last. */
export async function confirmVideoUpload(input: TvVideoStart & { key: string; token: string; title: string; length?: number }): Promise<void> {
  if (!isR2Configured()) throw notReady();
  if (!isVideoFile(input.key) || !videoTokenMatches(input.token, input.key, input)) throw new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
  const discard = () => removeObjects([input.key]).catch(() => undefined);
  try {
    if (!sniffVideo(await uploadedStart(input.key, input.size))) throw new ServiceError(422, "Berkas bukan video MP4 atau WebM.");
    const items = await itemsOrWait();
    const fresh = { kind: "video", title: input.title, body: input.key, seconds: 15, sort_order: nextOrder(items) };
    // The file's length, as the admin's browser read it, for the board for old TVs. Before the migration that keeps it: added without.
    let { error } = await createPrivilegedClient().from("pw_tv_items").insert(input.length ? { ...fresh, extra: { length: input.length } } : fresh);
    if (error && noSlug(error) && input.length) ({ error } = await createPrivilegedClient().from("pw_tv_items").insert(fresh));
    if (error) { if (error.code === "23514") throw new ServiceError(503, `Video menunggu migrasi ${TV_VIDEO_MIGRATION}.`); databaseError(error); }
  } catch (error) { await discard(); throw error; }
  invalidate();
}

/**
 * Where a TV gets a video file from: a short-lived address in storage (which answers in parts, as
 * a video player asks), or null. Only for a video row that is shown, or that takes the TVs over.
 */
export async function videoAddress(itemId: string): Promise<string | null> {
  if (!isR2Configured()) return null;
  const { data, error } = await createPrivilegedClient().from("pw_tv_items").select("id,kind,body,active").eq("id", itemId).maybeSingle();
  if (error || !data || data.kind !== "video" || !isVideoFile(data.body as string)) return null;
  if (!data.active) {
    const { takeover } = await readTakeover();
    if (!takeoverRuns(takeover, Date.now()) || takeover.itemId !== itemId) return null;
  }
  return presignDownload(data.body as string, { seconds: 6 * 3600 });
}

/* ---- A picture's sound file, in two steps like the videos ------------------------------------------ */

function audioSignature(key: string, input: TvAudioStart, expires: number): string {
  const secret = praWamSecret();
  if (!secret) throw new ServiceError(503, "Login Pra WAM belum disiapkan.");
  return createHmac("sha256", secret).update(`tv-audio\0${input.itemId}\0${key}\0${input.size}\0${input.mime}\0${expires}`).digest("hex");
}
function audioTokenMatches(token: string, key: string, input: TvAudioStart, now = Date.now()): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(audioSignature(key, input, expires), "hex"));
}
/** A sound file is small, but the token is kept for an hour like a slow connection needs. */
const AUDIO_TOKEN_SECONDS = 3600;
const noPicture = () => new ServiceError(422, "Suara hanya bisa ditambahkan ke tayangan gambar.");

/** Only a picture row (never a template that fills itself) can have a sound. */
async function pictureRow(itemId: string): Promise<{ extra: ItemRow["extra"] }> {
  const { data, error } = await createPrivilegedClient().from("pw_tv_items").select("kind,extra").eq("id", itemId).maybeSingle();
  if (error) { if (noTable(error)) throw waitingForItems(); databaseError(error); }
  if (!data) throw new ServiceError(404, "Tayangan ini tidak ditemukan. Muat ulang halaman.");
  if (data.kind !== "gambar") throw noPicture();
  return { extra: data.extra as ItemRow["extra"] };
}

/** Step one: where to put the sound file of a picture row, and a token to confirm it with. */
export async function startAudioUpload(input: TvAudioStart): Promise<{ key: string; uploadUrl: string; token: string }> {
  if (!isR2Configured()) throw notReady();
  await pictureRow(input.itemId);
  const key = tvAudioKey(randomUUID(), input.mime);
  const expires = Math.floor(Date.now() / 1000) + AUDIO_TOKEN_SECONDS;
  return { key, uploadUrl: await presignUpload(key, input.mime, input.size), token: `${expires}.${audioSignature(key, input, expires)}` };
}

/** Step two: the file is there with the agreed size and is the kind of sound it was said to be; then the row keeps it, and its older sound leaves storage. */
export async function confirmAudioUpload(input: TvAudioStart & { key: string; token: string; name: string }): Promise<void> {
  if (!isR2Configured()) throw notReady();
  if (!isAudioFile(input.key) || !audioTokenMatches(input.token, input.key, input)) throw new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
  const discard = () => removeObjects([input.key]).catch(() => undefined);
  let older: string | undefined;
  try {
    if (sniffAudio(await uploadedStart(input.key, input.size)) !== input.mime) throw new ServiceError(422, "Berkas bukan suara MP3, M4A, OGG, atau WAV.");
    const { extra } = await pictureRow(input.itemId);
    older = extra?.audio;
    const kept = { ...(extra ?? {}), audio: input.key, audio_name: input.name || "Suara" };
    const { data, error } = await createPrivilegedClient().from("pw_tv_items").update({ extra: kept }).eq("id", input.itemId).select("id");
    if (error) databaseError(error);
    if (!data?.length) throw new ServiceError(404, "Tayangan ini tidak ditemukan. Muat ulang halaman.");
  } catch (error) { await discard(); throw error; }
  if (older && older !== input.key && isAudioFile(older)) await removeObjects([older]).catch(() => undefined);
  invalidate();
}

/**
 * Where a TV gets a picture's sound from: a short-lived address in storage, or null. Only for a
 * picture row that is shown, or that takes the TVs over.
 */
export async function audioAddress(itemId: string): Promise<string | null> {
  if (!isR2Configured()) return null;
  const { data, error } = await createPrivilegedClient().from("pw_tv_items").select("id,kind,active,extra").eq("id", itemId).maybeSingle();
  const key = (data?.extra as { audio?: string } | null)?.audio;
  if (error || !data || data.kind !== "gambar" || !key || !isAudioFile(key)) return null;
  if (!data.active) {
    const { takeover } = await readTakeover();
    if (!takeoverRuns(takeover, Date.now()) || takeover.itemId !== itemId) return null;
  }
  return presignDownload(key, { seconds: 6 * 3600 });
}

export async function updateSlide(id: string, change: { title?: string; seconds?: number; active?: boolean }): Promise<void> {
  const { data, error } = await createPrivilegedClient().from("pw_tv_slides").update(change).eq("id", id).select("id");
  if (error) fail(error);
  if (!data?.length) throw new ServiceError(404, "Gambar ini tidak ditemukan. Muat ulang halaman.");
  invalidate();
}

export async function deleteSlide(id: string): Promise<void> {
  // The picture's row goes with it, and so does that row's sound file: read before the row is gone.
  const { data: linked } = await createPrivilegedClient().from("pw_tv_items").select("extra").eq("slide_id", id);
  const sounds = (linked ?? []).map(row => (row.extra as { audio?: string } | null)?.audio).filter((key): key is string => typeof key === "string" && isAudioFile(key));
  const { data, error } = await createPrivilegedClient().from("pw_tv_slides").delete().eq("id", id).select("image_key");
  if (error) fail(error);
  if (!data?.length) throw new ServiceError(404, "Gambar ini tidak ditemukan. Muat ulang halaman.");
  if (isR2Configured()) await removeObjects([...data.map(row => row.image_key as string), ...sounds]).catch(() => undefined);
  invalidate();
}

/** The pictures in a new order: every picture must be named once. */
export async function orderSlides(ids: readonly string[]): Promise<void> {
  const slides = await readSlides();
  if (new Set(ids).size !== ids.length || ids.length !== slides.length || slides.some(slide => !ids.includes(slide.id))) {
    throw new ServiceError(409, "Daftar gambar sudah berubah. Muat ulang halaman, lalu urutkan lagi.");
  }
  const client = createPrivilegedClient();
  const results = await Promise.all(ids.map((id, index) => client.from("pw_tv_slides").update({ sort_order: index + 1 }).eq("id", id)));
  const failed = results.find(result => result.error);
  if (failed?.error) fail(failed.error);
  invalidate();
}

/** A meeting photo's bytes for a TV, or null: only one the "Foto meeting" template plays now. */
export async function meetingPhotoImage(photoId: string, now = new Date()): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (!isR2Configured()) return null;
  const { meetingPhotos } = await content(now);
  if (!meetingPhotos.some(photo => photo.id === photoId)) return null;
  const { data, error } = await createPrivilegedClient().from("pw_session_minute_photos").select("file_key").eq("id", photoId).maybeSingle();
  if (error || !data) return null;
  return readObject(data.file_key as string);
}

/**
 * A person's profile photo for a TV, or null: only one on the ranking the TVs play now. The address
 * names a mark made from the person's id (never the id itself), which only this ranking knows.
 */
export async function rankPhotoImage(token: string, now = new Date()): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (!isR2Configured()) return null;
  const { rank } = await content(now);
  const employeeId = rank?.ids.get(token);
  if (!employeeId) return null;
  const { data, error } = await createPrivilegedClient().from("pw_accounts").select("photo_key,active").eq("employee_id", employeeId).maybeSingle();
  const row = data as { photo_key: string | null; active: boolean } | null;
  if (error || !row?.photo_key || !row.active) return null;
  const image = await readObject(row.photo_key);
  return image && /^image\/(webp|jpeg|png)$/.test(image.type) ? image : null;
}

/** One picture's bytes, or null. A TV only gets pictures that are in the loop. */
export async function slideImage(id: string, onlyActive: boolean): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (!isR2Configured()) return null;
  const { data, error } = await createPrivilegedClient().from("pw_tv_slides").select("image_key,active").eq("id", id).maybeSingle();
  if (error) { if (missing(error)) return null; databaseError(error); }
  if (!data || (onlyActive && !data.active)) return null;
  if (onlyActive) {
    // With the playlist, the picture's row decides: hidden there (or gone from it) means not shown to any TV.
    const { data: row, error: rowError } = await createPrivilegedClient().from("pw_tv_items").select("id,active").eq("slide_id", id).maybeSingle();
    if (rowError && !noTable(rowError)) databaseError(rowError);
    if (!rowError && !row?.active) {
      // Hidden, but it is what takes the TVs over now: then it is shown after all.
      const { takeover } = await readTakeover();
      const taken = takeoverRuns(takeover, Date.now()) ? await createPrivilegedClient().from("pw_tv_items").select("slide_id").eq("id", takeover.itemId).maybeSingle() : null;
      if (taken?.data?.slide_id !== id) return null;
    }
  }
  return readObject(data.image_key);
}

/* ---- What a TV plays ---------------------------------------------------------------------------- */

/**
 * The week's room use, a day at a time, each day's rooms in the rooms' own order (rooms not in use
 * that day are left out). One read for the whole week; every day empty before the rooms' migrations.
 */
async function weekDays(dates: readonly string[]): Promise<TvDay[]> {
  let rooms: Awaited<ReturnType<typeof listRooms>> = [], uses: RoomUse[] = [];
  try { [rooms, uses] = await Promise.all([listRooms(), roomUsesBetween(dates[0], dates[dates.length - 1])]); }
  catch { /* nothing to show yet */ }
  return dates.map(date => {
    const dayStart = Date.parse(wibInstant(date, "00:00")), dayEnd = dayStart + 24 * 3_600_000;
    const today = uses.filter(use => Date.parse(use.startsAt) < dayEnd && Date.parse(use.endsAt) > dayStart);
    return {
      date,
      rooms: rooms.flatMap((room): TvRoom[] => {
        const entries = today.filter(use => use.roomId === room.id).map(use => ({
          key: `${use.source}:${use.sourceId}`, title: use.title ?? use.label, by: use.by ?? "", person: use.byName ?? "", dept: use.byDept ?? "",
          // A hold from yesterday or into tomorrow is cut at the day's edges.
          start: wibDate(use.startsAt) < date ? "00:00" : wibTime(use.startsAt),
          end: wibDate(use.endsAt) > date ? "24:00" : wibTime(use.endsAt),
          startsAt: use.startsAt, endsAt: use.endsAt,
        })).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
        return entries.length ? [{ id: room.id, name: room.name, entries }] : [];
      }),
    };
  });
}

/*
 * Every TV asks every 10 seconds and all get the same content, so it is read at most once in six
 * seconds per server instance; a change by the admin clears it here (other instances catch up
 * within the six seconds).
 */
const FRESH_MS = 6_000;
/**
 * Pra WAM's countdown for the board (10 Nov 2026): from Timeline's forums and events, only their
 * names and dates (the board is open to anyone who knows its address). None when it cannot be read.
 */
async function boardTimeline(date: string): Promise<{ countdown: Countdown | null; timeline: TvTimelineEntry[] }> {
  const { items } = await timelineItems(null).catch(() => ({ items: [] }));
  const entries = timelineMonths(items, date).flatMap(month => month.entries);
  const days = (to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)) / 86_400_000);
  const left = (count: number) => (count <= 0 ? "hari ini" : count === 1 ? "besok" : `${count} hari lagi`);
  return {
    countdown: timelineCountdown(entries, date),
    // For the "timeline" template: what is on and what comes next, names and dates only.
    timeline: entries.filter(entry => entry.state !== "selesai").slice(0, 12).map(entry => ({
      id: entry.id, title: entry.title, when: entry.when, hours: entry.hours, state: entry.state === "berlangsung" ? "berlangsung" as const : "akan" as const, color: entry.color,
      left: entry.state === "berlangsung" ? `berakhir ${left(days(entry.to))}` : `mulai ${left(days(entry.from))}`,
    })),
  };
}

/**
 * Panitia's announcements for the "pengumuman" template: only those sent to everyone (the board
 * is open to anyone who knows its address, so nothing meant for one unit, session or person),
 * the last four of the past two weeks. None when they cannot be read.
 */
async function boardNotes(now: Date): Promise<TvNote[]> {
  try {
    const since = new Date(now.getTime() - 14 * 86_400_000).toISOString();
    const { data, error } = await createPrivilegedClient().from("pw_announcements").select("id,title,body,created_at")
      .eq("kind", "pengumuman").eq("audience_label", "Semua peserta").gte("created_at", since).order("created_at", { ascending: false }).limit(4);
    if (error) return [];
    return (data ?? []).map(row => ({ ...namelessNote({ id: row.id as string, title: row.title as string, body: row.body as string }), at: row.created_at as string }));
  } catch { return []; }
}

/**
 * The "foto_meeting" template's photos: those of the MoMs sent in the last 30 days that did not stay
 * out of Telegram, newest first, at most twelve, each named by its meeting and day. None when they
 * cannot be read (before the MoM migrations).
 */
async function boardMeetingPhotos(now: Date): Promise<{ id: string; caption: string }[]> {
  try {
    const client = createPrivilegedClient();
    const since = new Date(now.getTime() - TV_MEETING_PHOTOS.days * 86_400_000).toISOString();
    const { data: sent, error } = await client.from("pw_session_minutes").select("session_id")
      .not("sent_at", "is", null).gte("sent_at", since).eq("telegram_off", false).order("sent_at", { ascending: false }).limit(60);
    if (error || !sent?.length) return [];
    const ids = sent.map(row => row.session_id as string);
    const [{ data: photos, error: photoError }, { data: sessions }] = await Promise.all([
      client.from("pw_session_minute_photos").select("id,session_id,created_at").in("session_id", ids).order("created_at", { ascending: false }).limit(TV_MEETING_PHOTOS.most),
      client.from("pw_sessions").select("id,title,starts_at").in("id", ids),
    ]);
    if (photoError || !photos?.length) return [];
    const dayMonthOf = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
    return photos.map(photo => {
      const session = (sessions ?? []).find(row => row.id === photo.session_id);
      const day = session?.starts_at ? ` · ${dayMonthOf.format(new Date(session.starts_at as string)).replace(/\.$/, "")}` : "";
      return { id: photo.id as string, caption: session ? `${session.title as string}${day}` : "Foto meeting" };
    });
  } catch { return []; }
}

/**
 * The "foto_acara" template's photos: the event photos marked for the TV in the last 14 days, newest first, at most thirty,
 * each named by its caption or its event. None when they cannot be read (before the gallery's TV migration).
 */
async function boardEventPhotos(now: Date): Promise<{ id: string; caption: string; sign?: { title: string; line: string }; upload?: TvUpload }[]> {
  try {
    const since = new Date(now.getTime() - TV_EVENT_PHOTOS.days * 86_400_000).toISOString();
    const db = createPrivilegedClient();
    // Hosting's visit photos marked for the TV (10 Dec 2026) play here too, newest first among the event photos.
    // And the photos of the Unggah foto albums (10 Dec 2026), each with its album's signature.
    const [{ data, error }, visits, albums] = await Promise.all([
      db.from("gallery_photos").select("id,event_id,caption,tv_at,events(title)")
        .eq("on_tv", true).in("status", ["ready", "pending"]).gte("tv_at", since).order("tv_at", { ascending: false }).limit(TV_EVENT_PHOTOS.most * 3),
      tvVisitPhotos(since, TV_EVENT_PHOTOS.most),
      tvAlbumPhotos(since, TV_EVENT_PHOTOS.most),
    ]);
    let events: { id: string; caption: string; at: string; sign?: { title: string; line: string } }[] = [];
    if (!error && data?.length) {
      // An event whose admin switched the TV off (gallery_settings.tv_enabled) keeps its photos off the screen; no row means on.
      const off = await db.from("gallery_settings").select("event_id").eq("tv_enabled", false);
      const muted = new Set(off.error ? [] : (off.data ?? []).map(row => row.event_id as string));
      events = data.filter(row => !muted.has(row.event_id as string)).map(row => {
        const named = row.events as unknown as { title: string } | { title: string }[] | null;
        const title = Array.isArray(named) ? named[0]?.title : named?.title;
        return { id: row.id as string, caption: (row.caption as string) || title || "Foto acara", at: (row.tv_at as string) ?? "" };
      });
    }
    type Photo = { id: string; caption: string; at: string; sign?: { title: string; line: string }; upload?: TvUpload };
    const signed: Photo[] = albums.map(({ sign, upload, ...photo }) => ({ ...photo, ...(sign ? { sign } : {}), ...(upload ? { upload } : {}) }));
    return ([...events, ...visits, ...signed] as Photo[]).sort((a, b) => b.at.localeCompare(a.at)).slice(0, TV_EVENT_PHOTOS.most)
      .map(({ id, caption, sign, upload }) => ({ id, caption, ...(sign ? { sign } : {}), ...(upload ? { upload } : {}) }));
  } catch { return []; }
}

/** Who has a birthday on this date (Data karyawan, Tanggal lahir), active people only; none before the birth-date migration. */
async function boardBirthdays(date: string): Promise<BoardBirthday[]> {
  try {
    const read = (fields: string) => createPrivilegedClient().from("employees").select(fields).eq("active", true).not("birth_date", "is", null).limit(2000);
    // The photo's columns arrive with migration 202612080008: before it the cards have no photo.
    let { data, error } = await read("id,full_name,nickname,birth_date,birthday_photo_key,birthday_photo_cut");
    if (error) ({ data, error } = await read("id,full_name,nickname,birth_date"));
    if (error || !data?.length) return [];
    const today = birthdayDate(date);
    return (data as unknown as Record<string, unknown>[]).filter(row => birthdayIsOn(row.birth_date as string, date)).slice(0, TV_BIRTHDAYS_MOST)
      .map(row => ({
        id: row.id as string, name: row.full_name as string, call: callName({ fullName: row.full_name as string, nickname: row.nickname as string | null }), ...today,
        photoKey: (row.birthday_photo_key as string | null | undefined) ?? null, cut: row.birthday_photo_cut === true,
      }));
  } catch { return []; }
}

/** What a TV gets of a birthday: the card's words and its photo's address (no key, no id of the storage). */
function publicBirthday(person: BoardBirthday): TvBirthdayToday {
  const secret = praWamSecret();
  const photo = person.photoKey && secret ? tvBirthdayPhotoApi(birthdayPhotoToken(secret, person.id), person.photoKey.split("/").pop()?.replace(".webp", "")) : "";
  return { id: person.id, name: person.name, call: person.call, day: person.day, month: person.month, photo, cut: !!photo && person.cut };
}
/** A birthday as the server keeps it for the day: the card's words, and the photo's key (never sent to a TV). */
type BoardBirthday = TvBirthdayToday & { photoKey: string | null; cut: boolean };
/** A photo is shown by a mark of the person, never their id. */
export const birthdayPhotoToken = (secret: string, employeeId: string) => createHmac("sha256", secret).update(`tv-ultah:${employeeId}`).digest("hex").slice(0, 20);
/** A birthday photo's bytes for a TV, or null: only one on a card the TVs play today. */
export async function birthdayPhotoImage(token: string, now = new Date()): Promise<{ bytes: Uint8Array; type: string } | null> {
  const secret = praWamSecret();
  if (!isR2Configured() || !secret) return null;
  const { birthdays } = await content(now);
  const person = birthdays.find(item => item.photoKey && birthdayPhotoToken(secret, item.id) === token);
  if (!person?.photoKey) return null;
  const image = await readObject(person.photoKey);
  return image && /^image[/](webp|jpeg|png)$/.test(image.type) ? image : null;
}

/** An event photo's bytes (the display size) for a TV, or null: only one the "Foto acara" template plays now. */
export async function eventPhotoImage(photoId: string, now = new Date()): Promise<{ bytes: Uint8Array; type: string } | null> {
  if (!isR2Configured()) return null;
  const { eventPhotos } = await content(now);
  if (!eventPhotos.some(photo => photo.id === photoId)) return null;
  const { data, error } = await createPrivilegedClient().from("gallery_photos").select("large_key").eq("id", photoId).maybeSingle();
  const key = !error && data ? data.large_key as string : await visitPhotoLargeKey(photoId) ?? await albumPhotoLargeKey(photoId);
  return key ? readObject(key) : null;
}

/** WLM's race as a TV plays it, and which mark in a picture's address is whose (kept a minute: it asks WLM's whole board). */
type RankBoard = { rank: TvRank; ids: Map<string, string> };
let rankKept: { at: number; board: RankBoard | null } | null = null;
const RANK_FRESH_MS = 60_000;
export const rankPhotoToken = (secret: string, employeeId: string) => createHmac("sha256", secret).update(`tv-peringkat:${employeeId}`).digest("hex").slice(0, 20);
async function boardRank(now: Date): Promise<RankBoard | null> {
  if (rankKept && now.getTime() - rankKept.at < RANK_FRESH_MS) return rankKept.board;
  let board: RankBoard | null = rankKept?.board ?? null;
  try {
    const wlm = await tvLeaderboard(now);
    if (wlm.migrated) {
      const secret = praWamSecret();
      const ids = new Map<string, string>();
      // A photo is shown by a mark of the person, never their id; without the server's secret there are initials only.
      const photoOf = (person: { employeeId: string; photo?: string | null }) => {
        if (!person.photo || !secret) return null;
        const token = rankPhotoToken(secret, person.employeeId);
        ids.set(token, person.employeeId);
        return tvRankPhotoApi(token, new URL(person.photo, "http://tv.invalid").searchParams.get("v") ?? undefined);
      };
      board = { rank: buildRank({ today: wlm.today, lastMonthDay: wlm.lastMonthDay, items: wlm.items, champion: wlm.lastMonthChampion, photoOf, abbreviate: abbreviateDepartment }), ids };
    }
  } catch { /* WLM cannot be read now: the last board stays, or the row is passed over */ }
  rankKept = { at: now.getTime(), board };
  return board;
}

type Content = {
  date: string; days: TvDay[]; slides: SlideRow[]; settings: TvSettings; look: WamLook; countdown: Countdown | null;
  items: ItemRow[] | null; allSlides: SlideRow[]; timeline: TvTimelineEntry[]; notes: TvNote[];
  welcomes: TvWelcome[]; takeover: TvTakeover | null; meetingPhotos: { id: string; caption: string }[]; eventPhotos: { id: string; caption: string }[]; birthdays: BoardBirthday[];
  /** The pictures that came from a meeting photo: they run in the photo row of a TV in two rows. */
  fromMeeting: Set<string>;
  /** WLM's race, read only when a row of it plays or takes the TVs over. */
  rank: RankBoard | null;
};
let kept: { at: number; content: Content } | null = null;
const invalidate = () => { kept = null; };

async function content(now: Date): Promise<Content> {
  const date = wibDate(now.toISOString());
  if (kept && kept.content.date === date && now.getTime() - kept.at < FRESH_MS) return kept.content;
  const [days, slides, settings, look, { countdown, timeline }, items, { takeover }, fromMeeting] = await Promise.all([weekDays(weekOf(date)), readSlides(), readSettings(), readWamLook(), boardTimeline(date), readItems(), readTakeover(), meetingSlides()]);
  // The visits are read only when the playlist has their template (shown, or taking the TVs over).
  const welcomes = items?.some(item => item.kind === "sambutan" && (item.active || item.id === takeover?.itemId)) ? await boardWelcomes(now) : [];
  // The announcements are read only when the playlist has their template.
  const notes = items?.some(item => item.kind === "pengumuman" && (item.active || item.id === takeover?.itemId)) ? await boardNotes(now) : [];
  // The meeting photos are read only when the playlist has their template.
  const meetingPhotos = items?.some(item => item.kind === "foto_meeting" && (item.active || item.id === takeover?.itemId)) ? await boardMeetingPhotos(now) : [];
  // The event photos are read only when the playlist has their template.
  const eventPhotos = items?.some(item => item.kind === "foto_acara" && (item.active || item.id === takeover?.itemId)) ? await boardEventPhotos(now) : [];
  // The birthdays are read only when the playlist has their template.
  const birthdays = items?.some(item => item.kind === "ultah_karyawan" && (item.active || item.id === takeover?.itemId)) ? await boardBirthdays(date) : [];
  // WLM's race is read only when the playlist has its template.
  const rank = items?.some(item => item.kind === "peringkat" && (item.active || item.id === takeover?.itemId)) ? await boardRank(now) : null;
  const fresh = { date, days, slides: slides.filter(slide => slide.active), settings, look, countdown, items, allSlides: slides, timeline, notes, welcomes, takeover, meetingPhotos, eventPhotos, birthdays, fromMeeting, rank };
  kept = { at: now.getTime(), content: fresh };
  return fresh;
}

/** What plays now; `imageSrc` gives each picture's address (a TV's goes through its key, the admin's through the admin API). */
export async function tvFeed(imageSrc: (slideId: string) => string, now = new Date(), screen: { id: string; reloadAt: string | null; playsVideo?: boolean; layout?: TvLayout; sound?: boolean; ownList?: boolean } | null = null): Promise<TvFeed> {
  const { date, days, slides, settings, look, countdown, items, allSlides, timeline, notes, welcomes, takeover, meetingPhotos, eventPhotos, birthdays, fromMeeting, rank } = await content(now);
  // The playlist, narrowed to this TV, today and this time of day. A picture's row carries its picture's id, so its address is the picture's.
  const at = { date, time: wibTime(now.toISOString()), screenId: screen?.id ?? null, ownList: screen?.ownList === true };
  // Tayangkan sekarang: while one row takes this TV over, it plays that row alone, whatever the row's own schedule says.
  const taken = takeoverOn(takeover, { now: now.getTime(), screenId: at.screenId }) ? items?.find(item => item.id === takeover.itemId) : undefined;
  const showing = (taken ? [taken] : items?.filter(item => itemShows({ ...scheduleOf(item), active: item.active }, at)))
    ?.filter(item => item.kind !== "gambar" || allSlides.some(slide => slide.id === item.slide_id))
    // A countdown whose time came and went (past its "Waktunya" moment) leaves by itself.
    ?.filter(item => item.kind !== "hitung_mundur" || !timerExpired(item.extra?.at ?? "", now.getTime()));
  // A countdown kept in a corner stays out of the loop (while a row takes the TV over, it is that row alone, so it plays as a slide).
  const pinned = taken ? [] : (showing ?? []).filter(item => item.kind === "hitung_mundur" && item.extra?.pin === true);
  const looped = showing?.filter(item => !pinned.includes(item));
  // A TV in two rows: its photos run below and leave the playlist. Not while a row takes it over, and not when nothing would be left on top.
  const below = !taken && screen?.layout === "dua_baris" ? (looped ?? []).filter(item => inStrip({ kind: item.kind, strip: item.extra?.strip, fromMeeting: !!item.slide_id && fromMeeting.has(item.slide_id) })) : [];
  const strip = below.length && below.length < (looped?.length ?? 0) ? below : [];
  const playlist: TvPlayItem[] | undefined = looped?.filter(item => !strip.includes(item))
    // A TV told not to play videos passes over every video row.
    .filter(item => item.kind !== "video" || screen?.playsVideo !== false)
    // A video file's place in storage stays here: the TV gets an address of this site instead.
    .map(item => item.kind === "video" && isVideoFile(item.body) ? { ...item, body: "", video_src: tvVideoApi(item.id) } : { ...item, video_src: "" })
    .map(item => ({ id: item.slide_id ?? item.id, kind: item.kind, title: item.title, body: item.body, seconds: item.seconds, ...(item.slide_id ? { src: imageSrc(item.slide_id) } : item.video_src ? { src: item.video_src } : {}), ...(item.kind === "sambutan" || item.kind === "tamu" ? { design: welcomeDesign(item.design) } : {}), ...(item.kind === "ultah" ? { call: item.extra?.call ?? "", date: item.extra?.date ?? "", cut: item.extra?.cut === true } : {}), ...(item.kind === "ultah" || item.kind === "ultah_karyawan" ? { card: tvBirthdayCard(item.extra?.card) } : {}),
      // A video plays with its sound when its row says so and this TV is not kept silent.
      ...(item.kind === "sambutan" || item.kind === "tamu" ? signSettings({ shift: item.extra?.shift, scale: item.extra?.scale }) : {}),
      ...(item.kind === "hitung_mundur" ? { at: item.extra?.at ?? "", style: tvTimerStyle(item.extra?.style), ...(item.extra?.from ? { from: item.extra.from } : {}) } : {}),
      // A picture's sound: only for a TV that may play sound, and only as this site's address (storage stays private).
      ...(item.kind === "gambar" && item.extra?.audio && screen?.sound !== false ? { audio: tvAudioApi(item.id) } : {}),
      ...(item.kind === "video" && item.extra?.sound === true && screen?.sound !== false ? { sound: true } : {}), ...(item.kind === "video" && item.extra?.length ? { length: item.extra.length } : {}), ...(item.kind === "video" ? { titleShow: tvTitleShow(item.extra?.title_show) } : {}) }));
  return {
    now: now.toISOString(), date, days, settings, look, countdown, version: BUILD,
    slides: slides.map(slide => ({ id: slide.id, title: slide.title, seconds: slide.seconds, src: imageSrc(slide.id) })),
    ...(playlist ? { playlist } : {}),
    ...(playlist?.some(item => item.kind === "timeline") ? { timeline } : {}),
    ...(playlist?.some(item => item.kind === "pengumuman") ? { notes } : {}),
    ...(playlist?.some(item => item.kind === "sambutan") ? { welcomes } : {}),
    ...(playlist?.some(item => item.kind === "foto_meeting") ? { meetingPhotos: meetingPhotos.map(photo => ({ ...photo, src: tvMeetingPhotoApi(photo.id) })) } : {}),
    ...(playlist?.some(item => item.kind === "foto_acara") ? { eventPhotos: eventPhotos.map(photo => ({ ...photo, src: tvEventPhotoApi(photo.id) })) } : {}),
    ...(playlist?.some(item => item.kind === "ultah_karyawan") ? { birthdays: birthdays.map(person => publicBirthday(person)) } : {}),
    ...(playlist?.some(item => item.kind === "peringkat") && rank ? { rank: rank.rank } : {}),
    ...(pinned.length ? { timers: pinned.map((item): TvTimerPin => ({ id: item.id, title: item.title, note: item.body, at: item.extra?.at ?? "", corner: tvTimerCorner(item.extra?.corner) })) } : {}),
    ...(taken ? { takeover: taken.id } : {}),
    ...(strip.length ? { strip: strip.map(item => ({ id: item.slide_id!, src: imageSrc(item.slide_id!), title: item.title })) } : {}),
    ...(screen ? { reloadAt: screen.reloadAt } : {}),
  };
}

/** This build of the site, so a TV can tell when a newer one answers (Vercel names each deployment; "dev" on a laptop). */
const BUILD = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || "dev";

const SEEN_EVERY_MS = 60_000;
const SHOWING_EVERY_MS = 20_000;

/**
 * The TV at an address, or null for one that does not exist (or before its migration). The
 * address is the TV's short slug ("lobi"); a TV made before those still answers at its long key.
 * Notes when it was last seen and its screen size, at most once a minute.
 */
export async function screenForKey(key: unknown, size?: { width: number; height: number }, now = new Date(), showing?: string): Promise<{ id: string; reloadAt: string | null; playsVideo: boolean; layout: TvLayout; sound: boolean; ownList: boolean } | null> {
  const byKey = looksLikeTvKey(key);
  if (!byKey && !looksLikeTvSlug(key)) return null;
  const client = createPrivilegedClient();
  type Found = { id: string; last_seen_at: string | null; last_width: number | null; last_height: number | null; reload_at?: string | null; last_item?: string | null; plays_video?: boolean | null; layout?: string | null; sound?: boolean | null; own_list?: boolean | null };
  const find = (columns: string) => { const found = client.from("pw_tv_screens").select(columns); return (byKey ? found.eq("key_hash", hashTvKey(key)) : found.eq("slug", key)).maybeSingle(); };
  // With the playlist's migration a TV also has a reload request and says what it shows; before it, neither.
  let playlistReady = true;
  let { data: row, error } = await find("id,last_seen_at,last_width,last_height,reload_at,last_item,plays_video,layout,sound,own_list");
  // Before the migration that gives a TV a list of its own: the same without it.
  if (error && noSlug(error)) ({ data: row, error } = await find("id,last_seen_at,last_width,last_height,reload_at,last_item,plays_video,layout,sound"));
  // Before the migration that can keep a TV silent: the same without it.
  if (error && noSlug(error)) ({ data: row, error } = await find("id,last_seen_at,last_width,last_height,reload_at,last_item,plays_video,layout"));
  // Before the migration that lays a TV out in two rows: the same without it.
  if (error && noSlug(error)) ({ data: row, error } = await find("id,last_seen_at,last_width,last_height,reload_at,last_item,plays_video"));
  // Before the migration that lets a TV pass over videos: the same without it.
  if (error && noSlug(error)) ({ data: row, error } = await find("id,last_seen_at,last_width,last_height,reload_at,last_item"));
  if (error && noSlug(error)) { playlistReady = false; ({ data: row, error } = await find("id,last_seen_at,last_width,last_height")); }
  if (error) { if (missing(error) || noSlug(error)) return null; databaseError(error); }
  const data = row as unknown as Found | null;
  if (!data) return null;
  const resized = !!size && (size.width !== data.last_width || size.height !== data.last_height);
  const item = playlistReady && showing ? showing.slice(0, 80) : undefined;
  const quiet = data.last_seen_at ? now.getTime() - Date.parse(data.last_seen_at) : Infinity;
  // What it shows changes every few seconds: noted when it differs, but not more often than every twenty seconds.
  const changed = item !== undefined && item !== (data.last_item ?? "") && quiet >= SHOWING_EVERY_MS;
  if (size && (resized || changed || !data.last_seen_at || now.getTime() - Date.parse(data.last_seen_at) >= SEEN_EVERY_MS)) {
    await client.from("pw_tv_screens").update({ last_seen_at: now.toISOString(), last_width: size.width, last_height: size.height, ...(item !== undefined ? { last_item: item } : {}) }).eq("id", data.id);
  }
  return { id: data.id, reloadAt: data.reload_at ?? null, playsVideo: data.plays_video !== false, layout: tvLayout(data.layout), sound: data.sound !== false, ownList: data.own_list === true };
}
