import "server-only";
import {
  answerProblem, choiceClosed, closesAtProblem, optionView, CHOICE_EDIT_MAX_DAYS, CHOICE_MODES,
  type ChoiceAnswerInput, type ChoiceEditInput, type ChoiceInput, type ChoiceMode, type ChoiceResult, type ChoiceView,
} from "@/lib/main-wam/pilihan";
import { dayWord, wibDate, wibTime } from "@/lib/main-wam/rundown";
import { mainWamPath } from "@/lib/routes";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { csvCell } from "../responses";
import { createPrivilegedClient } from "../supabase/admin";
import { readNewColumns } from "./kolom-baru";
import { mwFail, mwMissing, mwWaiting, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { mainWamHidden } from "../main-wam-visibility";
import { mainWamAudience, sendMainWamNote, trySendMainWamNote } from "./notes";
import { mainWamPeople } from "./people";

/*
 * Pilihan peserta on the server (FigCraft 21c): a choice that rides on a panitia's Pengumuman
 * (mw_choices, keyed by the announcement's id). Who may answer is who the announcement reached (its
 * receipts); the answer is saved by mw_choice_answer under a lock, so a stock is never overrun. The
 * readers say `migrated: false` (or null, for one choice) before 202612220001 runs; the writers say
 * "menunggu pembaruan sistem" (503). Shapes and pure rules: src/lib/main-wam/pilihan.ts.
 *
 * Since 202612270001 a choice can also be for every peserta (audience "peserta": the members of the
 * kelompok; no receipts, so nothing in anyone's bell), be switched off (active), hold a total
 * (capacity), and be edited after it was made. Before that migration every choice reads as it always
 * did ("penerima", active, no total) and only the editing waits.
 *
 * Since 202612280060 one for every peserta can be only for the people with a seat on one trip (trip_id:
 * the meal on the train there, or back), read from the seats as they are now; and an option can have a
 * photo (image). Before that migration there is neither, and everything else works as before.
 */

export const CHOICE_MIGRATION = "202612220001_main_wam_pilihan.sql";
export const CHOICE_EDIT_MIGRATION = "202612270001_main_wam_pilihan_atur.sql";

const db = () => createPrivilegedClient();
const PAGE = 1000;

type Base = {
  id: string; title: string; body: string; mode: ChoiceMode; maxPicks: number;
  closesAt: string; closedAt: string | null; createdAt: string; createdBy: string | null; audience: string;
  forAll: boolean; tripId: string | null; active: boolean; total: number | null;
};
/** The columns of 202612270001 (not there yet = the choice as it always was) and trip_id of 202612280060. */
type AddedColumns = { audience?: string; active?: boolean; capacity?: number | null; trip_id?: string | null };
const ADDED = "audience,active,capacity";
const TRIP = "trip_id";
const added = (row: AddedColumns) => {
  const forAll = row.audience === "peserta";
  return { forAll, tripId: forAll ? row.trip_id ?? null : null, active: row.active !== false, total: row.capacity ?? null };
};
type OptionRow = { id: string; announcement_id: string; label: string; detail: string; stock: number | null; sort: number; image?: string };
type AnswerRow = { announcement_id: string; option_id: string; employee_id: string; created_at: string };
type ReceiptRow = { announcement_id: string; employee_id: string };
type Details = { options: Map<string, OptionRow[]>; answers: Map<string, AnswerRow[]>; reached: Map<string, string[]> };

const one = <T,>(value: T | T[] | null | undefined): T | null => (Array.isArray(value) ? value[0] ?? null : value ?? null);
const modeOf = (value: string): ChoiceMode => ((CHOICE_MODES as readonly string[]).includes(value) ? value as ChoiceMode : "satu");
const group = <T extends { announcement_id: string }>(rows: readonly T[]) => {
  const out = new Map<string, T[]>();
  for (const row of rows) out.set(row.announcement_id, [...(out.get(row.announcement_id) ?? []), row]);
  return out;
};

/** A read of choices with the columns of both later migrations, each left out on its own while it has not run; `fresh`: 202612270001 is there. */
async function readChoiceColumns<T extends { error: unknown }>(read: (columns: string) => PromiseLike<T>, base: string): Promise<T & { fresh: boolean }> {
  const all = await readNewColumns(read, `${base},${ADDED}`, TRIP);
  return all.error && mwMissing(all.error as DbError) ? { ...(await read(base)), fresh: false } : { ...all, fresh: !all.error };
}

/** Every row of a read past PostgREST's 1000-row page (receipts and answers of many choices). */
async function every<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: DbError | null }>): Promise<{ rows: T[]; error: DbError | null }> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (error) return { rows, error };
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < PAGE) return { rows, error: null };
  }
}

/** Every peserta: the members of the kelompok (interns and the panitia outside a kelompok are not). Throws the database's error. */
async function pesertaIds(): Promise<string[]> {
  const { rows, error } = await every<{ employee_id: string }>((from, to) => db().from("mw_group_members").select("employee_id").order("employee_id").range(from, to));
  if (error) throw error;
  return rows.map(row => row.employee_id);
}

/** Who has a seat on these trips (trip → people). Throws the database's error. */
async function seatedOn(tripIds: readonly string[]): Promise<Map<string, string[]>> {
  const { rows, error } = await every<{ trip_id: string; employee_id: string }>((from, to) => db().from("mw_trip_seats").select("trip_id,employee_id").in("trip_id", [...tripIds])
    .order("trip_id").order("employee_id").range(from, to));
  if (error) throw error;
  const out = new Map<string, string[]>();
  for (const row of rows) out.set(row.trip_id, [...(out.get(row.trip_id) ?? []), row.employee_id]);
  return out;
}

/** Still trying it out: only the penguji are let in, and they may answer a choice for every peserta too. */
const testing = async (context: Pick<MainWamContext, "settings">) => context.settings.mode !== "semua" || mainWamHidden();

/** The options, the answers and who it is for, for these choices (read at once). Throws the database's error. */
async function detailsOf(bases: readonly Pick<Base, "id" | "forAll" | "tripId">[]): Promise<Details> {
  const ids = bases.map(base => base.id);
  const sentIds = bases.filter(base => !base.forAll).map(base => base.id);
  const tripIds = [...new Set(bases.flatMap(base => base.tripId ?? []))];
  if (!ids.length) return { options: new Map(), answers: new Map(), reached: new Map() };
  const [options, answers, receipts, peserta, seated] = await Promise.all([
    readNewColumns(columns => db().from("mw_choice_options").select(columns).in("announcement_id", ids).order("sort").order("id"), "id,announcement_id,label,detail,stock,sort", "image"),
    every<AnswerRow>((from, to) => db().from("mw_choice_answers").select("announcement_id,option_id,employee_id,created_at").in("announcement_id", ids)
      .order("announcement_id").order("option_id").order("employee_id").range(from, to)),
    sentIds.length
      ? every<ReceiptRow>((from, to) => db().from("pw_notification_receipts").select("announcement_id,employee_id").in("announcement_id", sentIds)
        .order("announcement_id").order("employee_id").range(from, to))
      : { rows: [] as ReceiptRow[], error: null },
    bases.some(base => base.forAll && !base.tripId) ? pesertaIds() : [],
    tripIds.length ? seatedOn(tripIds) : new Map<string, string[]>(),
  ]);
  const failed = options.error ?? answers.error ?? receipts.error;
  if (failed) throw failed;
  const reached = new Map<string, string[]>();
  for (const row of receipts.rows) reached.set(row.announcement_id, [...(reached.get(row.announcement_id) ?? []), row.employee_id]);
  for (const base of bases) if (base.forAll) reached.set(base.id, base.tripId ? seated.get(base.tripId) ?? [] : peserta);
  return { options: group((options.data ?? []) as unknown as OptionRow[]), answers: group(answers.rows), reached };
}

const takersOf = (answers: readonly AnswerRow[]) => {
  const out = new Map<string, string[]>();
  for (const answer of answers) out.set(answer.option_id, [...(out.get(answer.option_id) ?? []), answer.employee_id]);
  return out;
};

function viewOf(base: Base, details: Details, me: string, now: Date): ChoiceView {
  const answers = details.answers.get(base.id) ?? [];
  const takers = takersOf(answers);
  const mine = answers.filter(answer => answer.employee_id === me).map(answer => answer.created_at).sort();
  const answered = new Set(answers.map(answer => answer.employee_id)).size;
  return {
    id: base.id, title: base.title, body: base.body, mode: base.mode, maxPicks: base.maxPicks, closesAt: base.closesAt,
    closed: choiceClosed(base, now),
    options: (details.options.get(base.id) ?? []).map(option => optionView(option, takers.get(option.id) ?? [], me)),
    answeredAt: mine.at(-1) ?? null,
    answered,
    reached: details.reached.get(base.id)?.length ?? 0,
    allTaken: base.total !== null && !mine.length && answered >= base.total,
  };
}

/* ── Peserta ─────────────────────────────────────────────────────────────────────────────────── */

type MineRow = {
  id: string; title: string; body: string; created_at: string; created_by: string | null; audience_label: string;
  mw_choices: ChoiceMeta | ChoiceMeta[] | null;
};
type ChoiceMeta = AddedColumns & { mode: string; max_picks: number; closes_at: string; closed_at: string | null };
const MINE = "id,title,body,created_at,created_by,audience_label";
const META = "mode,max_picks,closes_at,closed_at";

function baseOfMine(row: MineRow): Base | null {
  const meta = one(row.mw_choices);
  if (!meta) return null;
  return {
    id: row.id, title: row.title, body: row.body, mode: modeOf(meta.mode), maxPicks: meta.max_picks, closesAt: meta.closes_at, closedAt: meta.closed_at,
    createdAt: row.created_at, createdBy: row.created_by, audience: row.audience_label, ...added(meta),
  };
}

type MineRead = { id?: string; openAt?: Date; limit: number };
/** Announcements with their choice; `reach` narrows them to the ones that reached me, or to the ones for every peserta. */
function mineQuery(opts: MineRead, meta: string, receipts: boolean) {
  let query = db().from("pw_announcements").select(`${MINE}${receipts ? ",pw_notification_receipts!inner(employee_id)" : ""},mw_choices!inner(${meta})`);
  if (opts.id) query = query.eq("id", opts.id);
  if (opts.openAt) query = query.is("mw_choices.closed_at", null).gt("mw_choices.closes_at", opts.openAt.toISOString());
  return query;
}
const newest = (query: ReturnType<typeof mineQuery>, limit: number) => query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(limit);

/**
 * The choices I may see (newest first, at most `limit` of each kind), optionally only the open ones:
 * those an announcement brought me, and those for every peserta when I am one, or for a trip when I
 * have a seat on it (a penguji in mode uji sees them all). One that is switched off is left out.
 */
async function readMine(context: MainWamContext, opts: MineRead): Promise<{ migrated: boolean; bases: Base[] }> {
  const me = context.viewer.id;
  const [sent, all] = await Promise.all([
    readChoiceColumns(columns => newest(mineQuery(opts, columns, true).eq("pw_notification_receipts.employee_id", me), opts.limit), META),
    readNewColumns(columns => newest(mineQuery(opts, columns, false).eq("mw_choices.audience", "peserta").eq("mw_choices.active", true), opts.limit), `${META},${ADDED}`, TRIP),
  ]);
  if (sent.error) {
    if (mwMissing(sent.error)) return { migrated: false, bases: [] };
    databaseError({ message: sent.error.message ?? "", code: sent.error.code });
  }
  if (all.error && !mwMissing(all.error)) databaseError({ message: all.error.message ?? "", code: all.error.code });
  const basesOf = (data: unknown) => ((data ?? []) as MineRow[]).map(baseOfMine).filter((base): base is Base => !!base && base.active);
  const forAll = all.error ? [] : basesOf(all.data);
  const received = basesOf(sent.data).filter(base => !base.forAll);
  return { migrated: true, bases: [...(forAll.length && !await testing(context) ? await forMe(forAll, me) : forAll), ...received] };
}

/** Of the choices for every peserta, the ones for me: I am in a kelompok, or have a seat on the choice's trip. */
async function forMe(bases: Base[], me: string): Promise<Base[]> {
  const [peserta, trips] = await Promise.all([
    bases.some(base => !base.tripId) && isPeserta(me),
    bases.some(base => base.tripId) ? tripsOf(me) : new Set<string>(),
  ]);
  return bases.filter(base => base.tripId ? trips.has(base.tripId) : peserta);
}

async function tripsOf(id: string): Promise<Set<string>> {
  const { data, error } = await db().from("mw_trip_seats").select("trip_id").eq("employee_id", id);
  if (error) databaseError({ message: error.message ?? "", code: error.code });
  return new Set(((data ?? []) as { trip_id: string }[]).map(row => row.trip_id));
}

async function isPeserta(id: string): Promise<boolean> {
  const { data, error } = await db().from("mw_group_members").select("employee_id").eq("employee_id", id).limit(1);
  if (error) databaseError({ message: error.message ?? "", code: error.code });
  return (data ?? []).length > 0;
}

async function viewsOf(bases: Base[], me: string, now: Date): Promise<{ migrated: boolean; views: ChoiceView[] }> {
  try {
    const details = await detailsOf(bases);
    return { migrated: true, views: bases.map(base => viewOf(base, details, me, now)) };
  } catch (error) {
    if (mwMissing(error as DbError)) return { migrated: false, views: [] };
    return databaseError({ message: (error as DbError).message ?? "", code: (error as DbError).code });
  }
}

/** The choices that reached me: open ones first (soonest closing first), then closed ones newest first; at most 30. */
export async function choicesForMe(context: MainWamContext, now = new Date()): Promise<{ migrated: boolean; choices: ChoiceView[] }> {
  const read = await readMine(context, { limit: 60 });
  if (!read.migrated) return { migrated: false, choices: [] };
  const created = new Map(read.bases.map(base => [base.id, Date.parse(base.createdAt)]));
  const { migrated, views } = await viewsOf(read.bases, context.viewer.id, now);
  const choices = views.sort((a, b) => {
    if (a.closed !== b.closed) return a.closed ? 1 : -1;
    if (!a.closed) return Date.parse(a.closesAt) - Date.parse(b.closesAt);
    return (created.get(b.id) ?? 0) - (created.get(a.id) ?? 0);
  }).slice(0, 30);
  return { migrated, choices };
}

/** One choice as I see it; null when there is none, it did not reach me, or before the migration. */
export async function choiceForMe(context: MainWamContext, id: string, now = new Date()): Promise<ChoiceView | null> {
  const read = await readMine(context, { id, limit: 1 });
  const base = read.bases[0];
  if (!base) return null;
  const { views } = await viewsOf([base], context.viewer.id, now);
  return views[0] ?? null;
}

/**
 * Beranda's card: the open choices that reached me, the ones I have not answered first, then the
 * soonest to close; at most 3. Never fails Beranda: an error or a database before the migration is [].
 */
export async function choicesForHome(context: MainWamContext, now = new Date()): Promise<ChoiceView[]> {
  try {
    const read = await readMine(context, { openAt: now, limit: 20 });
    if (!read.bases.length) return [];
    const { views } = await viewsOf(read.bases, context.viewer.id, now);
    return views.filter(view => !view.closed)
      .sort((a, b) => Number(!!a.answeredAt) - Number(!!b.answeredAt) || Date.parse(a.closesAt) - Date.parse(b.closesAt))
      .slice(0, 3);
  } catch { return []; }
}

/** Why the database refused an answer, in words. */
function answerRefusal(error: DbError & { details?: string }, view: ChoiceView): never {
  if (mwMissing(error)) throw mwWaiting(CHOICE_MIGRATION);
  switch (error.message) {
    case "CHOICE_GONE": throw new ServiceError(404, "Pilihan tidak ditemukan.");
    case "CHOICE_TOTAL": throw new ServiceError(409, "Semua tempat sudah penuh. Kabari panitia.");
    case "CHOICE_CLOSED": throw new ServiceError(409, "Pilihan sudah ditutup.");
    case "CHOICE_COUNT": throw new ServiceError(422, view.mode === "satu" ? "Pilih satu saja." : `Pilih 1 sampai ${view.maxPicks}.`);
    case "CHOICE_OPTION": throw new ServiceError(422, "Pilihan tidak dikenali. Muat ulang halaman.");
    case "CHOICE_FULL": {
      const option = view.options.find(item => item.id === error.details);
      throw new ServiceError(409, `${option?.label ?? "Pilihan ini"} baru saja penuh. Pilih yang lain.`);
    }
  }
  return databaseError({ message: error.message ?? "", code: error.code });
}

/** Saves my answer (replacing an earlier one) and answers the choice as it is now. */
export async function answerChoice(context: MainWamContext, id: string, input: ChoiceAnswerInput, now = new Date()): Promise<ChoiceView> {
  const view = await choiceForMe(context, id, now);
  if (!view) throw new ServiceError(404, "Pilihan tidak ditemukan.");
  if (view.closed) throw new ServiceError(409, "Pilihan sudah ditutup.");
  const problem = answerProblem(view, input.optionIds);
  if (problem) throw new ServiceError(/penuh/.test(problem) ? 409 : 422, problem);
  const { error } = await db().rpc("mw_choice_answer", { p_announcement: id, p_employee: context.viewer.id, p_options: input.optionIds });
  if (error) answerRefusal(error, view);
  const fresh = await choiceForMe(context, id, new Date());
  if (!fresh) throw new ServiceError(404, "Pilihan tidak ditemukan.");
  return fresh;
}

/* ── Panitia ─────────────────────────────────────────────────────────────────────────────────── */

/** Who looks after the choices: a panitia in the app, or an admin in Admin WAM 2026 (id null: no employee behind the account). */
export type ChoiceManager = { viewer: { id: string | null }; settings: MainWamContext["settings"] };

/** Whether the choice's tables are there (Kirim pengumuman asks before it sends one with a choice). */
export async function choicesReady(): Promise<boolean> {
  const { error } = await db().from("mw_choices").select("announcement_id").limit(1);
  if (!error) return true;
  if (mwMissing(error)) return false;
  return databaseError({ message: error.message ?? "", code: error.code });
}

/** Stores the choice of an announcement just sent (Kirim pengumuman). Throws (503 before the migration). */
export async function createChoice(announcementId: string, input: ChoiceInput, by: string): Promise<void> {
  const { error } = await db().from("mw_choices").insert({
    announcement_id: announcementId, mode: input.mode, max_picks: input.mode === "satu" ? 1 : input.maxPicks, closes_at: input.closesAt, created_by: by,
  });
  if (error) mwFail(error, CHOICE_MIGRATION);
  const { error: optionError } = await db().from("mw_choice_options").insert(input.options.map((option, sort) => ({
    announcement_id: announcementId, label: option.label, detail: option.detail, stock: option.stock, sort,
  })));
  if (optionError) {
    await db().from("mw_choices").delete().eq("announcement_id", announcementId);
    if (optionError.code === "23505") throw new ServiceError(422, "Nama pilihan sudah ada.", { "choice.options": ["Nama pilihan sudah ada."] });
    mwFail(optionError, CHOICE_MIGRATION);
  }
}

type ResultRow = AddedColumns & {
  announcement_id: string; mode: string; max_picks: number; closes_at: string; closed_at: string | null; created_by: string | null; created_at: string;
  pw_announcements: { title: string; body: string; audience_label: string } | { title: string; body: string; audience_label: string }[] | null;
};
const RESULT = "announcement_id,mode,max_picks,closes_at,closed_at,created_by,created_at,pw_announcements!inner(title,body,audience_label)";

function baseOfResult(row: ResultRow): Base {
  const announcement = one(row.pw_announcements);
  return {
    ...added(row),
    id: row.announcement_id, title: announcement?.title ?? "", body: announcement?.body ?? "", mode: modeOf(row.mode), maxPicks: row.max_picks,
    closesAt: row.closes_at, closedAt: row.closed_at, createdAt: row.created_at, createdBy: row.created_by, audience: announcement?.audience_label ?? "",
  };
}

type People = Awaited<ReturnType<typeof mainWamPeople>>;
type Person = { id: string; name: string; department: string };
const byName = (a: Person, b: Person) => a.name.localeCompare(b.name, "id");
const personOf = (people: People, id: string): Person => {
  const person = people.get(id);
  return { id, name: person?.name ?? "Tanpa nama", department: person?.department.trim() ?? "" };
};

type ResultNotes = Pick<ChoiceResult, "testing" | "editable">;
function resultOf(base: Base, details: Details, people: People, now: Date, notes: ResultNotes): ChoiceResult {
  const answers = details.answers.get(base.id) ?? [];
  const takers = takersOf(answers);
  const answeredIds = new Set(answers.map(answer => answer.employee_id));
  const reachedIds = details.reached.get(base.id) ?? [];
  return {
    id: base.id, title: base.title, mode: base.mode, maxPicks: base.maxPicks, closesAt: base.closesAt, closed: choiceClosed(base, now), createdAt: base.createdAt,
    by: base.createdBy ? people.get(base.createdBy)?.name ?? null : null,
    audience: base.audience,
    options: (details.options.get(base.id) ?? []).map(option => {
      const ids = takers.get(option.id) ?? [];
      return { ...optionView(option, ids, null), mine: false as const, people: ids.map(id => personOf(people, id)).sort(byName) };
    }),
    answered: answeredIds.size,
    reached: reachedIds.length,
    waiting: reachedIds.filter(id => !answeredIds.has(id)).map(id => personOf(people, id)).sort(byName),
    total: base.total, active: base.active, forAll: base.forAll, ...notes,
  };
}

/** Every choice sent, newest first (at most 50), with its numbers. */
export async function choiceResults(context: ChoiceManager, now = new Date()): Promise<{ migrated: boolean; choices: ChoiceResult[] }> {
  const { data, error, fresh } = await readChoiceColumns(columns => db().from("mw_choices").select(columns).order("created_at", { ascending: false }).limit(50), RESULT);
  if (error) {
    if (mwMissing(error)) return { migrated: false, choices: [] };
    databaseError({ message: error.message ?? "", code: error.code });
  }
  const bases = ((data ?? []) as unknown as ResultRow[]).map(baseOfResult);
  let details: Details;
  try { details = await detailsOf(bases); } catch (failed) {
    if (mwMissing(failed as DbError)) return { migrated: false, choices: [] };
    return databaseError({ message: (failed as DbError).message ?? "", code: (failed as DbError).code });
  }
  const [people, trial] = await Promise.all([mainWamPeople(), testing(context)]);
  return { migrated: true, choices: bases.map(base => resultOf(base, details, people, now, { testing: trial, editable: fresh })) };
}

/** One choice, its base and its raw answers (for the result and the download). Null when there is none or before the migration. */
async function loadOne(id: string): Promise<{ base: Base; details: Details; people: People; fresh: boolean } | null> {
  const { data, error, fresh } = await readChoiceColumns(columns => db().from("mw_choices").select(columns).eq("announcement_id", id).maybeSingle(), RESULT);
  if (error) {
    if (mwMissing(error)) return null;
    databaseError({ message: error.message ?? "", code: error.code });
  }
  if (!data) return null;
  const base = baseOfResult(data as unknown as ResultRow);
  try {
    const [details, people] = await Promise.all([detailsOf([base]), mainWamPeople()]);
    return { base, details, people, fresh };
  } catch (failed) {
    if (mwMissing(failed as DbError)) return null;
    return databaseError({ message: (failed as DbError).message ?? "", code: (failed as DbError).code });
  }
}

/** One choice's result with who picked what and who has not answered; null when there is none. */
export async function choiceResult(context: ChoiceManager, id: string, now = new Date()): Promise<ChoiceResult | null> {
  const [loaded, trial] = await Promise.all([loadOne(id), testing(context)]);
  return loaded && resultOf(loaded.base, loaded.details, loaded.people, now, { testing: trial, editable: loaded.fresh });
}

const notFound = () => new ServiceError(404, "Pilihan tidak ditemukan.");

/** Tutup sekarang: nobody can answer any more (already closed: left as it is). */
export async function closeChoice(context: ChoiceManager, id: string, now = new Date()): Promise<ChoiceResult> {
  const result = await choiceResult(context, id, now);
  if (!result) throw notFound();
  if (result.closed) return result;
  const { error } = await db().from("mw_choices").update({ closed_at: now.toISOString() }).eq("announcement_id", id).is("closed_at", null);
  if (error) mwFail(error, CHOICE_MIGRATION);
  return { ...result, closed: true };
}

/** The choice to change; 404 when there is none, 503 before 202612270001. */
async function editableChoice(context: ChoiceManager, id: string, now: Date): Promise<ChoiceResult> {
  const result = await choiceResult(context, id, now);
  if (!result) throw notFound();
  if (!result.editable) throw mwWaiting(CHOICE_EDIT_MIGRATION);
  return result;
}
const reread = async (context: ChoiceManager, id: string, now: Date): Promise<ChoiceResult> => {
  const result = await choiceResult(context, id, now);
  if (!result) throw notFound();
  return result;
};

/** Atur kuota: the total, the options with their stock and the closing time, saved together under the choice's lock. */
export async function editChoice(context: ChoiceManager, id: string, input: ChoiceEditInput, now = new Date()): Promise<ChoiceResult> {
  const before = await editableChoice(context, id, now);
  // A closing time left as it was may have passed; a new one has to be ahead.
  if (Date.parse(input.closesAt) !== Date.parse(before.closesAt)) {
    const problem = closesAtProblem(input.closesAt, now, CHOICE_EDIT_MAX_DAYS);
    if (problem) throw new ServiceError(422, problem, { closesAt: [problem] });
  }
  const { error } = await db().rpc("mw_choice_edit", { p_announcement: id, p_capacity: input.total, p_closes: input.closesAt, p_options: input.options });
  if (error) {
    const option = before.options.find(item => item.id === (error as { details?: string }).details);
    const name = option?.label ?? "Pilihan ini";
    switch (error.message) {
      case "CHOICE_GONE": throw notFound();
      case "CHOICE_COUNT": throw new ServiceError(422, "Isi 2 sampai 12 pilihan.");
      case "CHOICE_OPTION": throw new ServiceError(409, "Daftar pilihannya sudah berubah. Muat ulang halaman.");
      case "CHOICE_USED": throw new ServiceError(409, `${name} sudah dipilih, jadi tidak bisa dihapus. Turunkan kuotanya saja.`);
      case "CHOICE_LOW": throw new ServiceError(409, `${name} sudah dipilih lebih banyak dari kuota itu. Muat ulang untuk melihat jumlahnya.`);
      case "CHOICE_TOTAL_LOW": throw new ServiceError(409, "Yang sudah memilih lebih banyak dari total itu. Muat ulang untuk melihat jumlahnya.");
    }
    if (error.code === "23505") throw new ServiceError(422, "Nama pilihan sudah ada.");
    mwFail(error, CHOICE_EDIT_MIGRATION);
  }
  return reread(context, id, now);
}

/**
 * Aktifkan: the peserta see it on Beranda and can answer (one that was closed opens again), and, when
 * asked, a notification to everyone it is for. `notified` is null without one, else how many got it (0: it failed).
 */
export async function activateChoice(context: ChoiceManager, id: string, notify: boolean, now = new Date()): Promise<{ result: ChoiceResult; notified: number | null }> {
  const before = await editableChoice(context, id, now);
  if (Date.parse(before.closesAt) <= now.getTime()) throw new ServiceError(422, "Jam tutupnya sudah lewat. Ubah dulu di Atur kuota.");
  const { error } = await db().from("mw_choices").update({ active: true, closed_at: null }).eq("announcement_id", id);
  if (error) mwFail(error, CHOICE_EDIT_MIGRATION);
  const result = await reread(context, id, now);
  if (!notify) return { result, notified: null };
  // Mode uji: the penguji, who are the ones that see it (sendMainWamNote never goes past them anyway).
  const people = result.forAll && result.testing
    ? await mainWamAudience(context.settings)
    : [...new Set([...result.waiting, ...result.options.flatMap(option => option.people)].map(person => person.id))];
  const notified = await trySendMainWamNote({
    kind: "pengumuman", title: result.title.slice(0, 150),
    body: `${result.options.some(option => option.stock !== null) ? "Tempat terbatas, yang lebih dulu memilih dapat tempat. " : ""}Ditutup ${closingWords(result.closesAt, now)}.`,
    to: { people, label: result.forAll ? "Peserta" : result.audience }, link: mainWamPath.choice(id), by: context.viewer.id, tag: `pilihan-${id}`,
  });
  return { result, notified };
}

/** Nonaktifkan: gone from the peserta's screens; the answers stay. */
export async function deactivateChoice(context: ChoiceManager, id: string, now = new Date()): Promise<ChoiceResult> {
  await editableChoice(context, id, now);
  const { error } = await db().from("mw_choices").update({ active: false }).eq("announcement_id", id);
  if (error) mwFail(error, CHOICE_EDIT_MIGRATION);
  return reread(context, id, now);
}

/** Kosongkan jawaban: every answer gone (after a trial), so the places are free again. */
export async function clearChoice(context: ChoiceManager, id: string, now = new Date()): Promise<ChoiceResult> {
  await editableChoice(context, id, now);
  const { error } = await db().from("mw_choice_answers").delete().eq("announcement_id", id);
  if (error) mwFail(error, CHOICE_MIGRATION);
  return reread(context, id, now);
}

/** "hari ini 18.00 WIB", "Sen, 4 Jan 18.00 WIB". */
export function closingWords(closesAt: string, now: Date): string {
  const day = dayWord(wibDate(closesAt), wibDate(now.toISOString()));
  return `${day.includes(",") ? day : day.toLocaleLowerCase("id")} ${wibTime(closesAt).replace(":", ".")} WIB`;
}

/** Ingatkan: a note to the people it reached who have not answered (only them). */
export async function remindChoice(context: ChoiceManager, id: string, now = new Date()): Promise<{ count: number }> {
  const result = await choiceResult(context, id, now);
  if (!result) throw notFound();
  if (result.closed) throw new ServiceError(409, "Pilihan sudah ditutup.");
  if (!result.active) throw new ServiceError(409, "Pilihan masih nonaktif. Aktifkan dulu.");
  if (!result.waiting.length) throw new ServiceError(422, "Semua sudah memilih.");
  const count = await sendMainWamNote({
    kind: "pengumuman",
    title: `Pengingat: ${result.title}`.slice(0, 150),
    body: `Kamu belum memilih. Ditutup ${closingWords(result.closesAt, now)}.`,
    to: { people: result.waiting.map(person => person.id), label: "Belum memilih" },
    link: mainWamPath.choice(id),
    by: context.viewer.id,
    tag: `pilihan-${id}`,
  });
  return { count };
}

const fileSlug = (title: string) => title.toLocaleLowerCase("id").normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "pilihan";
const wibStamp = (iso: string) => `${wibDate(iso)} ${wibTime(iso).replace(":", ".")}`;

/** Unduh: one row per person per picked option, then the people who have not answered. UTF-8 with BOM, comma, CRLF (as the repo's other exports). */
export async function choiceCsv(context: ChoiceManager, id: string, now = new Date()): Promise<{ filename: string; csv: string }> {
  const loaded = await loadOne(id);
  if (!loaded) throw notFound();
  const { base, details, people } = loaded;
  const result = resultOf(base, details, people, now, { testing: await testing(context), editable: loaded.fresh });
  const at = new Map((details.answers.get(base.id) ?? []).map(answer => [`${answer.option_id}\0${answer.employee_id}`, answer.created_at]));
  const lines: string[][] = [["Pilihan", "Nama", "Departemen", "Waktu memilih (WIB)"]];
  for (const option of result.options) {
    for (const person of option.people) {
      const when = at.get(`${option.id}\0${person.id}`);
      lines.push([option.label, person.name, person.department, when ? wibStamp(when) : ""]);
    }
  }
  for (const person of result.waiting) lines.push(["Belum memilih", person.name, person.department, ""]);
  const csv = `\uFEFF${lines.map(line => line.map(cell => csvCell(cell)).join(",")).join("\r\n")}\r\n`;
  return { filename: `pilihan-${fileSlug(base.title)}-${wibDate(now.toISOString())}.csv`, csv };
}
