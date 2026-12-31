import "server-only";
import { namedNote, noteHasName } from "@/lib/name-slot";
import { demoSample } from "@/lib/main-wam/demo-sample";
import { sampleNotifications } from "@/lib/main-wam/sample";
import { announcementKind, notePushDelivery, notePushTopic, noteTone } from "@/lib/main-wam/notify";
import { linkFromStore, linkToStore } from "@/lib/main-wam/note-link";
import { noteHash } from "@/lib/main-wam/peserta/notifications";
import { chosenLabel, type DeliveryResult } from "@/lib/main-wam/panitia/recipients";
import { gameOfLink, practiceTitle } from "@/lib/main-wam/latihan";
import { NOTE_KIND } from "@/lib/main-wam/rows";
import { isTakeoverActive, toActiveMainWamHref } from "@/lib/main-wam/takeover";
import type { AnnouncementAudience, MainWamSettings, MwNotification, NoteKind, NoteTone, PinnedNote } from "@/lib/main-wam/types";
import { mainWamPath } from "@/lib/routes";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { listEvents } from "../pra-wam/events";
import { schedulePush, sendPush } from "../pra-wam/push";
import { HIDDEN_AUDIENCE_LABEL } from "@/lib/main-wam-visibility";
import { mainWamHidden } from "../main-wam-visibility";
import { demoOn } from "./demo";
import { mwFail, mwMissing } from "./errors";
import { readPractices } from "./latihan";
import { mainWamEventPeople, mainWamPeople } from "./people";
import { readMainWamSettingsNow, testerIds } from "./settings";

/*
 * Main WAM's notes on WAM's one inbox (docs/main-wam/KONTRAK.md §4): a note is a pw_announcements
 * row (event WAM 2026) with a receipt per person, so the bell, "dibaca", and Pra WAM's own
 * Notifikasi keep working; mw_notes adds its kind, link, pin and audience. Phones get it through
 * the existing Web Push with the topic notePushTopic gives. Only people Main WAM is on for receive
 * a note: everyone in mode semua, the penguji otherwise (so a test never reaches the whole office).
 */

const db = () => createPrivilegedClient();

async function wamEventId(): Promise<string> {
  const wam = (await listEvents()).events.find(event => event.kind === "wam");
  if (!wam) throw new ServiceError(503, "Acara WAM 2026 belum disiapkan. Hubungi tim CoE.");
  return wam.id;
}

/**
 * Who Main WAM is on for now, among everyone with an active WAM account (people.ts, the one list):
 * everyone in mode semua once the super admin shows Main WAM in Journey; else (another mode, or still
 * hidden whatever the mode) the penguji: the listed ones and Panitia WAM (20 Nov 2026, KONTRAK §15:
 * never Pra WAM's committee or admins by their role).
 */
export async function mainWamAudience(settings?: MainWamSettings): Promise<string[]> {
  const [{ mode }, people, hidden] = await Promise.all([settings ?? readMainWamSettingsNow(), mainWamEventPeople(), mainWamHidden()]);
  if (mode === "semua" && !hidden) return [...people.accounts];
  const listed = await testerIds();
  return people.accounts.filter(id => listed.has(id) || people.panitia.has(id));
}

/** The penguji and Panitia WAM: who hears of a practice, and nobody else. */
export async function practiceAudience(): Promise<string[]> {
  const [people, listed] = await Promise.all([mainWamEventPeople(), testerIds()]);
  return people.accounts.filter(id => listed.has(id) || people.panitia.has(id));
}
/**
 * Whether this is the app's own news of a game in practice (kind kuis: opened, finished, its recap). What the panitia write themselves always goes where they send it.
 * One that is over and not wiped yet still counts, so its last news never reaches the participants.
 */
async function ofPractice({ kind, link }: NoteInput): Promise<boolean> {
  const game = kind === "kuis" && link ? gameOfLink(link) : null;
  return !!game && !!(await readPractices())[game];
}

/** Who an announcement's audience means now, within Main WAM's audience. */
export async function resolveAudience(audience: AnnouncementAudience, settings?: MainWamSettings): Promise<{ ids: string[]; label: string; dropped?: number }> {
  const within = new Set(await mainWamAudience(settings));
  const keep = (ids: string[]) => [...new Set(ids)].filter(id => within.has(id));
  switch (audience.type) {
    // Hidden: "everyone" is the listed penguji, and says so (the TV and Pra WAM's lists read "Semua peserta").
    case "semua": return { ids: [...within], label: (await mainWamHidden()) ? HIDDEN_AUDIENCE_LABEL : "Semua peserta" };
    case "panitia": return { ids: keep([...(await mainWamEventPeople()).panitia]), label: "Panitia" };
    case "departemen": {
      const { data } = await db().from("employees").select("id").in("department", audience.departments).eq("active", true);
      return { ids: keep((data ?? []).map(row => row.id as string)), label: audience.departments.join(", ") };
    }
    // Chosen people: each once, only those Main WAM is on for; the others are counted, not sent to.
    case "orang": {
      const ids = keep(audience.ids);
      return { ids, label: chosenLabel(ids.length), dropped: new Set(audience.ids).size - ids.length };
    }
  }
}

export type NoteInput = {
  kind: NoteKind;
  title: string;
  body: string;
  /** Who gets it: an audience (announcements) or exact people (the app's own notes). */
  to: { audience: AnnouncementAudience } | { people: string[]; label: string };
  /** Where a tap goes (a Main WAM path); none = Notifikasi. */
  link?: string;
  /** Pengumuman penting: pinned on Beranda until then. */
  pinnedUntil?: string | null;
  /** The person sending (panitia), or null for the app itself. */
  by: string | null;
  /** Notes with the same tag replace each other on a phone (the latest about one session). */
  tag?: string;
  /** Leave one person out (who made the change). */
  except?: string;
  /** Wait for the phones (the panitia's send says what reached them) instead of pushing after the response. */
  awaitPush?: boolean;
  /** For kind momen: a photo hidden by panitia (pushed; likes are not). */
  photoHidden?: boolean;
  /** A kiriman spesial of kind lain (Undangan Award Night, Wrapped): rings the phone too. */
  special?: boolean;
  /** Seconds the push service keeps trying; none = the kind's own (notePushDelivery). */
  pushTtl?: number;
  /** The phone's text for one person (their name in it). A "{nama}" in `title` or `body` needs none: it is filled per phone here, and in the bell when that person reads it. */
  pushTextFor?: (employeeId: string) => { title: string; body: string };
  /** Beranda's banner: warning for a change to act on; none = the app decides (noteTone). */
  tone?: NoteTone;
};

/** The phones' text of a note with "{nama}" in it; none without (one text for all). The names unread: the text without a name, never the slot. */
async function textPerPerson({ title, body }: NoteInput): Promise<NoteInput["pushTextFor"]> {
  if (!noteHasName({ title, body })) return undefined;
  const people = await mainWamPeople().catch(() => null);
  return id => namedNote({ title, body }, people?.get(id)?.name);
}

/** Writes the note to every recipient's bell and pushes it; how many got it. Throws (503 before the migration). */
export async function sendMainWamNote(input: NoteInput): Promise<number> {
  return (await sendMainWamNoteDetailed(input)).count;
}

/**
 * The same, and what reached the phones when `awaitPush` is set (else `delivery` is null: the push
 * goes after the response). `delivery.sent` and friends count phones, `withoutPhone` the people with none.
 */
export async function sendMainWamNoteDetailed(sent: NoteInput): Promise<{ id: string; audience: string; count: number; delivery: DeliveryResult | null }> {
  const [settings, practice] = await Promise.all([readMainWamSettingsNow(), ofPractice(sent)]);
  const input = practice ? { ...sent, title: practiceTitle(sent.title) } : sent;
  const [resolved, within, eventId, hidden, trying] = await Promise.all([
    "audience" in input.to ? resolveAudience(input.to.audience, settings) : { ids: input.to.people, label: input.to.label, dropped: 0 },
    "audience" in input.to ? null : mainWamAudience(settings).then(ids => new Set(ids)),
    // No recipients is said first (422); the missing event only matters when there are some.
    wamEventId().catch((error: unknown) => ({ error })),
    mainWamHidden(),
    practice ? practiceAudience().then(ids => new Set(ids)) : null,
  ]);
  const ids = resolved.ids.filter(id => id !== input.except && (!within || within.has(id)) && (!trying || trying.has(id)));
  if (!ids.length) throw new ServiceError(422, "Belum ada penerima untuk pilihan ini.");
  if (typeof eventId !== "string") throw eventId.error;
  const { data, error } = await db().from("pw_announcements")
    // Hidden: never a committee announcement (kind pengumuman shows in Pra WAM's sent list, BOD's numbers and the office TV).
    .insert({ event_id: eventId, kind: hidden ? "sesi" : announcementKind(input.kind), title: input.title, body: input.body, audience_label: resolved.label.slice(0, 300), created_by: input.by })
    .select("id").single();
  if (error) databaseError(error);
  const link = input.link ?? "";
  const insertNote = (targetLink: string) => db().from("mw_notes").insert({
    announcement_id: data.id, kind: input.kind, link: targetLink, pinned_until: input.pinnedUntil ?? null, tone: input.tone ?? null,
    // Chosen people are stored as a count, never as the ids (the receipts say who).
    audience: "audience" in input.to ? (input.to.audience.type === "orang" ? { type: "orang", count: ids.length } : input.to.audience) : { type: "orang" }, updated_by: input.by,
  });
  let { error: noteError } = await insertNote(linkToStore(link));
  if (noteError?.code === "23514" && /^\/(?:wam2026|wam)(?=$|[/?#])/.test(link)) {
    ({ error: noteError } = await insertNote(link.replace(/^\/(?:wam2026|wam)(?=$|[/?#])/, "/wam/acara")));
  }
  if (noteError) { await db().from("pw_announcements").delete().eq("id", data.id); mwFail(noteError); }
  for (let at = 0; at < ids.length; at += 500) {
    const { error: receiptError } = await db().from("pw_notification_receipts").insert(ids.slice(at, at + 500).map(employee_id => ({ announcement_id: data.id, employee_id })));
    if (receiptError) databaseError(receiptError);
  }
  // The tap opens the note's own sheet in Notifikasi (a note without a link), or where it points.
  const takeover = isTakeoverActive({ shown: !hidden, mode: settings.mode, replacePraWam: settings.moduleConfig.replacePraWam });
  const pushUrl = toActiveMainWamHref(link || `${mainWamPath.notifications}#${noteHash(data.id)}`, takeover);
  const payload = { title: input.title, body: input.body, url: pushUrl, tag: input.tag ?? data.id, kind: input.kind };
  const topic = notePushTopic(input.kind, { photoHidden: input.photoHidden, special: input.special });
  const textFor = input.pushTextFor ?? await textPerPerson(input);
  const how = { ...notePushDelivery(input.kind), ...(input.pushTtl ? { ttl: input.pushTtl } : {}), ...(textFor ? { textFor } : {}) };
  if (!input.awaitPush) {
    await schedulePush(ids, payload, topic, how).catch(() => undefined);
    return { id: data.id, audience: resolved.label, count: ids.length, delivery: null };
  }
  const pushed = await sendPush(ids, payload, topic, new Date(), how).catch(() => null);
  return {
    id: data.id, audience: resolved.label, count: ids.length,
    delivery: pushed && {
      sent: pushed.sent, failed: pushed.failed, removed: pushed.removed, people: ids.length, ready: pushed.ready, dropped: resolved.dropped ?? 0,
      // Everyone with no phone: those the push found without, and all of them while the server has no keys.
      withoutPhone: pushed.ready ? pushed.withoutPhone : ids,
    },
  };
}

/** The same, but never throws (a note about a change never stops the change). */
export async function trySendMainWamNote(input: NoteInput): Promise<number> {
  try { return await sendMainWamNote(input); } catch { return 0; }
}

type NoteMeta = { kind: string; link: string; pinned_until: string | null; tone: string | null };
type NoteRow = {
  id: string; title: string; body: string; created_at: string;
  pw_notification_receipts: { read_at: string | null } | { read_at: string | null }[] | null;
  mw_notes: NoteMeta | NoteMeta[] | null;
};
const one = <T,>(value: T | T[] | null | undefined): T | null => (Array.isArray(value) ? value[0] ?? null : value ?? null);
const NOTE_META = "mw_notes!inner(kind,link,pinned_until,tone)";

function itemOf(row: NoteRow): MwNotification {
  const note = one(row.mw_notes);
  const kind = note ? NOTE_KIND(note.kind) : "lain";
  return {
    id: row.id, kind, title: row.title, body: row.body, createdAt: row.created_at, readAt: one(row.pw_notification_receipts)?.read_at ?? null,
    link: linkFromStore(note?.link ?? "") || null, pinnedUntil: note?.pinned_until ?? null, tone: noteTone({ kind, title: row.title, tone: note?.tone }),
  };
}

/** What one person reads: "{nama}" is their nama panggilan (people are read only when a note has it; unread, the name is left out). */
export async function forReader<T extends { title: string; body: string }>(employeeId: string, items: T[]): Promise<T[]> {
  if (!items.some(noteHasName)) return items;
  const name = await mainWamPeople().then(people => people.get(employeeId)?.name, () => null);
  return items.map(item => namedNote(item, name));
}

/**
 * The person's notifications of WAM 2026, the newest 100 first, and how many are unread. The inbox is
 * shared with Pra WAM, so only announcements with an mw_notes row count (owner 25 Dec 2026: no Pra WAM here). One query from the announcements through the person's receipts, ordered by the
 * announcement's time (audit S8: never a cut of receipts in no order, which could drop the newest).
 */
export async function myMainWamNotifications(employeeId: string): Promise<{ items: MwNotification[]; unread: number; migrated: boolean }> {
  const real = await realNotifications(employeeId);
  if (real.items.length || !(await demoOn())) return real;
  // Mode demo: the sample's notifications while the inbox is empty.
  const items = demoSample(sampleNotifications).map(item => ({ ...item, tone: noteTone(item) }));
  return { items, unread: items.filter(item => !item.readAt).length, migrated: true };
}

/** The person's unread notes of WAM 2026 (the bell's dot, the app icon's badge): `mw_notes!inner` leaves Pra WAM's out. */
const countUnread = (employeeId: string) => db().from("pw_announcements")
  .select("id,pw_notification_receipts!inner(read_at),mw_notes!inner(kind)", { count: "exact", head: true })
  .eq("pw_notification_receipts.employee_id", employeeId).is("pw_notification_receipts.read_at", null);

/** The bell's count for the shell; never throws (no dot when it cannot be read). */
export async function mainWamUnread(employeeId: string): Promise<number> {
  try {
    const { count, error } = await countUnread(employeeId);
    return error ? 0 : count ?? 0;
  } catch { return 0; }
}

async function realNotifications(employeeId: string): Promise<{ items: MwNotification[]; unread: number; migrated: boolean }> {
  const [list, unread] = await Promise.all([
    db().from("pw_announcements")
      .select(`id,title,body,created_at,pw_notification_receipts!inner(read_at),${NOTE_META}`)
      .eq("pw_notification_receipts.employee_id", employeeId)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100),
    countUnread(employeeId),
  ]);
  const failed = list.error ?? unread.error;
  if (failed) {
    if (mwMissing(failed)) return { items: [], unread: 0, migrated: false };
    databaseError(failed);
  }
  return { items: await forReader(employeeId, ((list.data ?? []) as unknown as NoteRow[]).map(itemOf)), unread: unread.count ?? 0, migrated: true };
}

/**
 * Pengumuman penting still pinned for this person now, newest first (Beranda's banner), each with
 * its tone. Read on their own (the pin's index), so a long inbox never pushes a pinned one out (S8).
 */
export async function pinnedForMe(employeeId: string, now = new Date()): Promise<PinnedNote[]> {
  const real = await realPinned(employeeId, now);
  if (real.length || !(await demoOn())) return real;
  return demoSample(sampleNotifications, now).map(item => ({ ...item, tone: noteTone(item) }))
    .filter((item): item is PinnedNote => item.kind === "pengumuman" && !!item.pinnedUntil && Date.parse(item.pinnedUntil) > now.getTime());
}

async function realPinned(employeeId: string, now: Date): Promise<PinnedNote[]> {
  try {
    const { data, error } = await db().from("pw_announcements")
      .select("id,title,body,created_at,pw_notification_receipts!inner(read_at),mw_notes!inner(kind,link,pinned_until,tone)")
      .eq("pw_notification_receipts.employee_id", employeeId).eq("mw_notes.kind", "pengumuman").gt("mw_notes.pinned_until", now.toISOString())
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(20);
    if (error) return [];
    return (await forReader(employeeId, ((data ?? []) as unknown as NoteRow[]).map(itemOf)))
      .filter((item): item is PinnedNote => item.kind === "pengumuman" && !!item.pinnedUntil && Date.parse(item.pinnedUntil) > now.getTime());
  } catch { return []; }
}

/** Mark one, or all of WAM 2026's notes, read (Pra WAM's stay unread in Pra WAM). */
export async function markMainWamRead(employeeId: string, announcementId?: string): Promise<void> {
  let ids = announcementId ? [announcementId] : [];
  if (!announcementId) {
    const { data, error } = await db().from("pw_announcements")
      .select("id,pw_notification_receipts!inner(read_at),mw_notes!inner(kind)")
      .eq("pw_notification_receipts.employee_id", employeeId).is("pw_notification_receipts.read_at", null).limit(1000);
    if (error) databaseError(error);
    ids = (data ?? []).map(row => row.id as string);
  }
  // In parts: the ids travel in the request's address.
  for (let at = 0; at < ids.length; at += 100) {
    const { error } = await db().from("pw_notification_receipts").update({ read_at: new Date().toISOString() })
      .eq("employee_id", employeeId).in("announcement_id", ids.slice(at, at + 100)).is("read_at", null);
    if (error) databaseError(error);
  }
}
