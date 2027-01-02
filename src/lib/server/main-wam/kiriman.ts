import "server-only";
import {
  SPECIAL_KINDS, fillName, hasNameSlot, specialStatus, welcomeTextOf, withoutName,
  type KirimanData, type KirimanInput, type SpecialAudience, type SpecialCard, type SpecialKind, type SpecialSend, type WelcomeText,
} from "@/lib/main-wam/kiriman";
import { isAwardNight } from "@/lib/main-wam/award-session";
import { isNavigatorPosition } from "@/lib/main-wam/navigator";
import type { NoteKind } from "@/lib/main-wam/types";
import { mainWamPath } from "@/lib/routes";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { adminWaiting, db } from "./admin/common";
import { mwMissing, type DbError } from "./errors";
import { mainWamAudience, sendMainWamNoteDetailed } from "./notes";
import { mainWamEventPeople, mainWamPeople } from "./people";
import { sharedRead } from "../shared-read";
import { testerIds } from "./settings";
import { wrappedVideoAdmin } from "./wrapped";

/*
 * Kiriman spesial on the server (src/lib/main-wam/kiriman.ts): the admin's settings, the send (a Main WAM note
 * with push to each person, kind "lain", that opens the kiriman's page), the test to the penguji, the reminder,
 * the scheduled send (claimed by the first Beranda or admin load after its time), and the Beranda card.
 */

type SendRow = {
  kind: SpecialKind; title: string; body: string; audience: SpecialAudience; send_at: string | null; card_until: string | null;
  sent_at: string | null; sent_count: number; test_sent_at: string | null;
  /** Migration 202612280040: absent before it. */
  card?: unknown; interns?: boolean;
};
type RecipientRow = { kind: SpecialKind; employee_id: string; seq: number; test: boolean; opened_at: string | null };

const FIRST_COLUMNS = "kind,title,body,audience,send_at,card_until,sent_at,sent_count,test_sent_at";
const SEND_COLUMNS = `${FIRST_COLUMNS},card,interns`;
export const SPECIAL_HREF: Record<SpecialKind, string> = { kamar: mainWamPath.roomWelcome, undangan: mainWamPath.awardNight, wrapped: mainWamPath.wrapped };
/** All three ring the phone (`special` for the two of kind "lain", which is otherwise the bell only), except 21.00 to 06.00 WIB. */
const NOTE_KIND: Record<SpecialKind, NoteKind> = { kamar: "kamar", undangan: "lain", wrapped: "lain" };

function fail(error: DbError): never {
  if (mwMissing(error)) throw adminWaiting();
  databaseError({ message: error.message ?? "", code: error.code });
}

/** Every kiriman's row. Before 202612280040 the first two work as they did, without the card's text and interns. */
async function rows(): Promise<{ migrated: boolean; sends: SendRow[] }> {
  const full = await db().from("mw_special_sends").select(SEND_COLUMNS);
  const { data, error } = full.error && mwMissing(full.error) ? await db().from("mw_special_sends").select(FIRST_COLUMNS) : full;
  if (error) { if (mwMissing(error)) return { migrated: false, sends: [] }; databaseError(error); }
  return { migrated: true, sends: (data ?? []) as SendRow[] };
}

/**
 * Who an audience reaches now: the penguji (listed, and Panitia WAM) or everyone Main WAM is on for. Navigator WAM
 * (interns) stand apart: they are not guests of Award Night and have no Wrapped (owner, 16 Dec 2026: 60 guests).
 */
async function audienceParts(audience: SpecialAudience): Promise<{ guests: string[]; interns: string[] }> {
  let ids: string[];
  if (audience === "semua") ids = await mainWamAudience();
  else {
    const [listed, people] = await Promise.all([testerIds(), mainWamEventPeople()]);
    ids = [...people.accounts].filter(id => listed.has(id) || people.panitia.has(id));
  }
  if (!ids.length) return { guests: [], interns: [] };
  const navigators = new Set<string>();
  for (let at = 0; at < ids.length; at += 500) {
    const { data, error } = await db().from("employees").select("id,position").in("id", ids.slice(at, at + 500));
    if (error) databaseError(error);
    for (const row of (data ?? []) as { id: string; position: string | null }[]) if (isNavigatorPosition(row.position)) navigators.add(row.id);
  }
  return { guests: ids.filter(id => !navigators.has(id)), interns: ids.filter(id => navigators.has(id)) };
}

/** Who this kiriman goes to: interns only with the welcome card, and only when Admin says so. */
async function recipientsOf(row: SendRow, audience: SpecialAudience): Promise<string[]> {
  const { guests, interns } = await audienceParts(audience);
  return row.kind === "kamar" && row.interns ? [...guests, ...interns] : guests;
}

/** Admin: every kiriman with their counts. Delivers any that are due first. */
export async function loadKiriman(): Promise<KirimanData> {
  await deliverDue().catch(() => undefined);
  const [{ migrated, sends }, penguji, semua, video, invitationVideo] = await Promise.all([
    rows(), audienceParts("penguji"), audienceParts("semua"), wrappedVideoAdmin().catch(() => null), wrappedVideoAdmin("undangan").catch(() => null),
  ]);
  const reach = { penguji: penguji.guests.length, semua: semua.guests.length };
  const internReach = { penguji: penguji.interns.length, semua: semua.interns.length };
  if (!migrated) return { migrated: false, sends: [], reach, internReach };
  const { data, error } = await db().from("mw_special_recipients").select("kind,employee_id,seq,test,opened_at").eq("test", false).limit(5000);
  if (error) fail(error);
  const real = (data ?? []) as RecipientRow[];
  const byKind = new Map(sends.map(row => [row.kind, row]));
  const out: SpecialSend[] = SPECIAL_KINDS.map(kind => {
    const row = byKind.get(kind);
    const mine = real.filter(item => item.kind === kind);
    const opened = mine.filter(item => item.opened_at).length;
    const base = {
      kind, title: row?.title ?? "", body: row?.body ?? "", audience: row?.audience ?? "penguji" as SpecialAudience,
      sendAt: row?.send_at ?? null, cardUntil: row?.card_until ?? null, sentAt: row?.sent_at ?? null,
      sentCount: row?.sent_count ?? 0, testSentAt: row?.test_sent_at ?? null, opened, unopened: mine.length - opened,
    };
    return {
      ...base, status: specialStatus(base), ...(row ? {} : { waiting: true }),
      ...(kind === "kamar" ? { card: welcomeTextOf(row?.card), interns: row?.interns ?? false } : {}),
    };
  });
  return { migrated: true, sends: out, reach, internReach, video, invitationVideo };
}

/** The note's text: the bell's row is one for everybody, so a name in it is said on each person's phone only. */
async function noteText(row: SendRow) {
  if (!hasNameSlot(row.title) && !hasNameSlot(row.body)) return { title: row.title, body: row.body };
  const people = await mainWamPeople();
  return {
    title: withoutName(row.title), body: withoutName(row.body),
    pushTextFor: (id: string) => {
      const name = people.get(id)?.name;
      return name ? { title: fillName(row.title, name), body: fillName(row.body, name) } : { title: withoutName(row.title), body: withoutName(row.body) };
    },
  };
}

/** Writes the recipients (running numbers in name order, after the ones already there) and sends the note. */
async function deliver(row: SendRow, ids: string[], test: boolean, by: string | null): Promise<number> {
  if (!ids.length) throw new ServiceError(422, "Belum ada penerima untuk pilihan ini.");
  const { data: existing, error } = await db().from("mw_special_recipients").select("employee_id,seq,test").eq("kind", row.kind).limit(5000);
  if (error) fail(error);
  const have = new Map(((existing ?? []) as { employee_id: string; seq: number; test: boolean }[]).map(item => [item.employee_id, item]));
  let next = Math.max(0, ...[...have.values()].map(item => item.seq)) + 1;
  const people = await mainWamPeople();
  const fresh = ids.filter(id => !have.has(id))
    .sort((a, b) => (people.get(a)?.fullName ?? "").localeCompare(people.get(b)?.fullName ?? "", "id"))
    .map(employee_id => ({ kind: row.kind, employee_id, seq: next++, test, sent_at: new Date().toISOString() }));
  if (fresh.length) {
    const { error: insertError } = await db().from("mw_special_recipients").insert(fresh);
    if (insertError) fail(insertError);
  }
  // A test person who now gets the real send counts as a real recipient. The welcome card comes folded again after a
  // test they opened (a next test, or the real send), so it waits on Beranda for them as for everyone else.
  const tried = ids.filter(id => have.get(id)?.test);
  const again = { ...(test ? {} : { test: false }), ...(row.kind === "kamar" ? { opened_at: null } : {}) };
  if (tried.length && Object.keys(again).length) {
    const { error: updateError } = await db().from("mw_special_recipients").update(again).eq("kind", row.kind).in("employee_id", tried);
    if (updateError) fail(updateError);
  }
  const sent = await sendMainWamNoteDetailed({
    kind: NOTE_KIND[row.kind], special: true, ...(await noteText(row)), to: { people: ids, label: test ? "Penguji" : row.audience === "semua" ? "Semua peserta" : "Penguji" },
    link: SPECIAL_HREF[row.kind], by, tag: `kiriman-${row.kind}`,
  });
  return sent.count;
}

async function one(kind: SpecialKind): Promise<SendRow> {
  const row = (await rows()).sends.find(item => item.kind === kind);
  if (!row) throw adminWaiting();
  return row;
}

/** Sends one kiriman for real, once: claims it first so two clicks (or a schedule) never send twice. */
async function sendReal(kind: SpecialKind, by: string | null): Promise<number> {
  const now = new Date().toISOString();
  const { data, error } = await db().from("mw_special_sends").update({ sent_at: now, updated_at: now })
    .eq("kind", kind).is("sent_at", null).select("kind").maybeSingle();
  if (error) fail(error);
  if (!data) throw new ServiceError(409, "Kiriman ini sudah terkirim.");
  try {
    const row = await one(kind);
    const count = await deliver(row, await recipientsOf(row, row.audience), false, by);
    await db().from("mw_special_sends").update({ sent_count: count }).eq("kind", kind);
    return count;
  } catch (cause) {
    // Not sent: free it for another try.
    await db().from("mw_special_sends").update({ sent_at: null }).eq("kind", kind);
    throw cause;
  }
}

/** A scheduled kiriman whose time has come goes out (called by Beranda and the admin page). */
export async function deliverDue(now = new Date()): Promise<void> {
  const { data, error } = await db().from("mw_special_sends").select("kind").is("sent_at", null).not("send_at", "is", null).lte("send_at", now.toISOString());
  if (error) return;
  for (const row of (data ?? []) as { kind: SpecialKind }[]) await sendReal(row.kind, null).catch(() => undefined);
}

/** Whether one waits to go out, asked once for everyone who opens Beranda within a few seconds: nearly always none does. */
const anyDue = sharedRead(async (): Promise<boolean> => {
  const { data, error } = await db().from("mw_special_sends").select("kind").is("sent_at", null).not("send_at", "is", null).lte("send_at", new Date().toISOString()).limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
});

/** Admin's actions. */
export async function saveKiriman(input: KirimanInput, by: string | null): Promise<string> {
  switch (input.action) {
    case "simpan": {
      const current = await one(input.kind);
      if (current.sent_at && input.audience !== current.audience) throw new ServiceError(409, "Kiriman ini sudah terkirim; penerimanya tidak bisa diubah lagi.");
      const own = input.kind === "kamar" ? { ...(input.card ? { card: input.card } : {}), ...(input.interns === undefined ? {} : { interns: input.interns }) } : {};
      if (current.sent_at && own.interns !== undefined && own.interns !== (current.interns ?? false)) throw new ServiceError(409, "Kiriman ini sudah terkirim; penerimanya tidak bisa diubah lagi.");
      if (input.sendAt && input.cardUntil && Date.parse(input.cardUntil) <= Date.parse(input.sendAt)) {
        throw new ServiceError(422, "Batas kartu Beranda harus setelah waktu kirim.");
      }
      const { error } = await db().from("mw_special_sends").update({
        title: input.title, body: input.body, audience: input.audience, send_at: current.sent_at ? current.send_at : input.sendAt,
        card_until: input.cardUntil, ...own, updated_at: new Date().toISOString(), updated_by: by,
      }).eq("kind", input.kind);
      if (error) fail(error);
      return input.sendAt && !current.sent_at ? "Jadwal kiriman tersimpan." : "Kiriman tersimpan.";
    }
    case "kirim": {
      const count = await sendReal(input.kind, by);
      return `Terkirim ke ${count} orang.`;
    }
    case "uji": {
      const row = await one(input.kind);
      const count = await deliver(row, await recipientsOf(row, "penguji"), true, by);
      await db().from("mw_special_sends").update({ test_sent_at: new Date().toISOString() }).eq("kind", input.kind);
      return `Uji coba terkirim ke ${count} penguji.`;
    }
    case "ingatkan": {
      const row = await one(input.kind);
      if (!row.sent_at) throw new ServiceError(409, "Kirim dulu sebelum mengingatkan.");
      const { data, error } = await db().from("mw_special_recipients").select("employee_id").eq("kind", input.kind).eq("test", false).is("opened_at", null).limit(5000);
      if (error) fail(error);
      const ids = ((data ?? []) as { employee_id: string }[]).map(item => item.employee_id);
      if (!ids.length) throw new ServiceError(422, "Semua penerima sudah membukanya.");
      await sendMainWamNoteDetailed({ kind: NOTE_KIND[row.kind], special: true, ...(await noteText(row)), to: { people: ids, label: "Belum membuka" }, link: SPECIAL_HREF[row.kind], by, tag: `kiriman-${row.kind}` });
      return `Pengingat terkirim ke ${ids.length} orang.`;
    }
  }
}

/** Beranda: the special cards for this person (received, not opened, and within the card's window). */
export async function mySpecialCards(employeeId: string, now = new Date()): Promise<SpecialCard[]> {
  if (await anyDue().catch(() => true)) await deliverDue(now).catch(() => undefined);
  const { data, error } = await db().from("mw_special_recipients").select("kind,opened_at,mw_special_sends!inner(card_until)").eq("employee_id", employeeId).is("opened_at", null);
  if (error) return [];
  return ((data ?? []) as unknown as { kind: SpecialKind; mw_special_sends: { card_until: string | null } | { card_until: string | null }[] }[])
    .filter(row => {
      const send = Array.isArray(row.mw_special_sends) ? row.mw_special_sends[0] : row.mw_special_sends;
      return !send?.card_until || Date.parse(send.card_until) > now.getTime();
    })
    .sort((a, b) => SPECIAL_KINDS.indexOf(a.kind) - SPECIAL_KINDS.indexOf(b.kind))
    .map(row => ({ kind: row.kind, href: SPECIAL_HREF[row.kind] }));
}

/** What a person holds of one kiriman: received or not, its running number of the total, opened. */
export async function mySpecial(kind: SpecialKind, employeeId: string): Promise<{ received: boolean; seq: number; total: number; opened: boolean }> {
  const [mine, total] = await Promise.all([
    db().from("mw_special_recipients").select("seq,opened_at").eq("kind", kind).eq("employee_id", employeeId).maybeSingle(),
    db().from("mw_special_recipients").select("employee_id", { count: "exact", head: true }).eq("kind", kind),
  ]);
  if (mine.error || !mine.data) return { received: false, seq: 0, total: total.count ?? 0, opened: false };
  return { received: true, seq: mine.data.seq as number, total: total.count ?? 0, opened: Boolean(mine.data.opened_at) };
}

/** What the welcome card says now (Admin WAM 2026); the approved wording when it cannot be read. */
export async function welcomeText(): Promise<WelcomeText> {
  const { data, error } = await db().from("mw_special_sends").select("card").eq("kind", "kamar").maybeSingle();
  return welcomeTextOf(error ? null : (data as { card: unknown } | null)?.card);
}

/** The person opened it (the envelope, or the Wrapped page): the Beranda card goes. */
export async function markSpecialOpened(kind: SpecialKind, employeeId: string): Promise<void> {
  const { error } = await db().from("mw_special_recipients").update({ opened_at: new Date().toISOString() })
    .eq("kind", kind).eq("employee_id", employeeId).is("opened_at", null);
  if (error && !mwMissing(error)) databaseError(error);
}

export type AwardNightInfo = { sessionId: string | null; startsAt: string | null; endsAt: string | null; place: string; dresscode: string };

/** The published Award Night session (by its title, as Detail sesi tells it apart), for the invitation. */
export async function awardNightInfo(): Promise<AwardNightInfo> {
  const { data, error } = await db().from("mw_sessions").select("id,title,starts_at,ends_at,place,dresscode")
    .eq("status", "terbit").or("title.ilike.%award night%,title.ilike.%awarding night%,title.ilike.%gala%").order("starts_at");
  type Row = { id: string; title: string; starts_at: string | null; ends_at: string | null; place: string | null; dresscode: string | null };
  // The free time before it names the evening too and starts earlier: the title tells them apart.
  const row = error ? undefined : ((data ?? []) as Row[]).find(item => isAwardNight(item.title));
  return { sessionId: row?.id ?? null, startsAt: row?.starts_at ?? null, endsAt: row?.ends_at ?? null, place: row?.place ?? "", dresscode: row?.dresscode ?? "" };
}
