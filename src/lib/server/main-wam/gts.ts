import "server-only";
import { levelLabel, type GameStatus } from "@/lib/main-wam/admin/game-data";
import { exampleTells, GUESS_NAME_MAX, listNames, namesShare, peopleIn, plainName, type NameScore, type PersonName } from "@/lib/main-wam/gts-nama";
import {
  GTS_EXTRA_MINUTES,
  GTS_OPEN_MINUTES,
  gtsGameName,
  gtsGuessRight,
  gtsNameText,
  gtsOptions,
  gtsPoints,
  gtsSessionOpen,
  gtsShownLevels,
  nameRight,
  sampleGtsControlView,
  sampleGtsView,
  type GtsAttemptView,
  type GtsControlInput,
  type GtsControlView,
  type GtsNameAnswer,
  type GtsPlayInput,
  type GtsQuestion,
  type GtsView,
} from "@/lib/main-wam/gts";
import { assignQuestions, isHard, seatPlace, type GtsPool } from "@/lib/main-wam/gts-soal";
import { teamAverage } from "@/lib/main-wam/klasemen";
import { isNavigator } from "@/lib/main-wam/navigator";
import { scoreNames } from "../ai/tugas/nilai-nama";
import { ServiceError } from "../config";
import { readAllPages } from "../postgrest";
import { isR2Configured, presignDownload } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";
import { demoOn } from "./demo";
import { readNewColumns } from "./kolom-baru";
import { mwFail, mwMissing, type DbError } from "./errors";
import { noteGameOpened } from "./game-notes";
import type { MainWamContext } from "./gate";
import { mainWamPeople } from "./people";
import { listGroupsReal, listTrips, seatsOf } from "./read";

/*
 * Guess the Spot on the server (migration 202612190003). The participant starts a level (a row in
 * mw_gts_attempts, its created_at is the clock) and gives one guess; the server works out the time,
 * whether the guess is right and the points from the slot (points_fast within target_sec, points_slow
 * after, guess_bonus for a right guess), and writes group_id with them, the two columns the Klasemen
 * sums (klasemen.ts). The unique (session_id, level, employee_id) keeps it one try per level.
 * A colleagues' photo (spot kategori "teman") has no choices: the names are typed and scored (nilai-nama.ts), and
 * saved in guessed_spot with their scores as JSON. Its spot keeps the names in `name` and the example answer the
 * panitia wrote in `distractors`.
 * Photos and choices of a session go out only while it is open. Panitia open and close a session
 * (status, opens_at, closes_at) and read each kelompok's progress.
 */

const db = () => createPrivilegedClient();
type Row = Record<string, unknown>;
const str = (value: unknown) => (typeof value === "string" ? value : "");
const num = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const strOrNull = (value: unknown) => str(value) || null;

const SESSION_COLUMNS = "id,title,sort,status,opens_at,closes_at";
const SLOT_COLUMNS = "session_id,level,spot_id,grid_size,target_sec,points_fast,points_slow,guess_bonus";

const notFound = () => new ServiceError(404, "Halaman tidak ditemukan.");
const NOT_OPEN = "Sesi ini belum dibuka atau sudah ditutup.";
const SPOT_COLUMNS = "id,name,category,image_key,distractors,active";
const ATTEMPT_COLUMNS = "id,session_id,level,created_at,duration_sec,guessed_spot,guess_correct,points";
const NOT_READY = "Foto spot tingkat ini belum disiapkan panitia.";

/** A read that fails for anything but a missing table is a real failure (an empty list must mean "nothing yet"). */
function readRows(result: { data: unknown; error: DbError | null }): Row[] {
  if (result.error) mwFail(result.error, "202612190003_main_wam_games");
  return (result.data ?? []) as Row[];
}

async function imageUrl(key: unknown): Promise<string | null> {
  const value = str(key);
  if (!value) return null;
  if (value.startsWith("/") || /^https:\/\//.test(value)) return value;
  if (!isR2Configured()) return null;
  try { return await presignDownload(value, { seconds: 3600 }); } catch { return null; }
}

const WIB = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false });
const clock = (iso: string | null) => (iso ? WIB.format(new Date(iso)).replace(":", ".") : "");
function windowOf(opens: string | null, closes: string | null): string {
  const valid = closes && (!opens || Date.parse(closes) > Date.parse(opens)) ? closes : null;
  const from = clock(opens);
  const to = clock(valid);
  if (from && to) return `${from} sampai ${to}`;
  return from ? `Mulai ${from}` : "";
}

type Slot = { level: number; spotId: string | null; grid: number; targetSec: number; pointsFast: number; pointsSlow: number; guessBonus: number };
const slotOf = (row: Row): Slot => ({
  level: num(row.level), spotId: strOrNull(row.spot_id), grid: num(row.grid_size, 4), targetSec: num(row.target_sec, 60),
  pointsFast: num(row.points_fast), pointsSlow: num(row.points_slow), guessBonus: num(row.guess_bonus),
});
type Spot = { active: boolean; name: string; person: boolean; people: string[]; imageKey: string | null; distractors: string[] };
const spotOf = (row: Row): Spot => ({
  active: row.active !== false,
  name: str(row.name), person: row.category === "teman", people: row.category === "teman" ? peopleIn(str(row.name)) : [], imageKey: strOrNull(row.image_key),
  distractors: Array.isArray(row.distractors) ? (row.distractors as unknown[]).map(str).filter(Boolean) : [],
});
const sessionOpen = (row: Row, now: Date) => gtsSessionOpen({ status: str(row.status), opensAt: strOrNull(row.opens_at), closesAt: strOrNull(row.closes_at) }, now);

/* ── Bank soal ────────────────────────────────────────────────────────────────────────────────── */

type Bank = { slots: Map<string, Slot[]>; extras: Map<string, { spotId: string; hard: boolean }[]>; spots: Map<string, Spot> };
const usable = (spot: Spot | undefined): spot is Spot => Boolean(spot?.name && spot.imageKey);

/**
 * The questions of these sessions: the photo of each slot, the extra ones of the bank (mw_gts_bank; none
 * before migration 202612280050), and `also`, the ones already started that may have left the bank since.
 */
async function readBank(sessionIds: string[], also: string[] = []): Promise<Bank> {
  const [slotsR, extrasR] = await Promise.all([
    db().from("mw_gts_slots").select(SLOT_COLUMNS).in("session_id", sessionIds).limit(500),
    db().from("mw_gts_bank").select("session_id,spot_id,hard").in("session_id", sessionIds).limit(1000),
  ]);
  const slotRows = readRows(slotsR);
  const extraRows = extrasR.error && mwMissing(extrasR.error) ? [] : readRows(extrasR);
  const spotIds = [...new Set([...slotRows, ...extraRows].map(row => str(row.spot_id)).concat(also).filter(Boolean))];
  const spots = new Map<string, Spot>();
  if (spotIds.length) for (const row of readRows(await db().from("mw_gts_spots").select(SPOT_COLUMNS).in("id", spotIds))) spots.set(str(row.id), spotOf(row));
  const slots = new Map<string, Slot[]>();
  const extras = new Map<string, { spotId: string; hard: boolean }[]>();
  for (const id of sessionIds) {
    const own = slotRows.filter(row => row.session_id === id).map(slotOf).sort((a, b) => a.level - b.level);
    slots.set(id, own);
    // A question that also has a slot counts once, by its slot.
    extras.set(id, extraRows.filter(row => row.session_id === id && !own.some(slot => slot.spotId === row.spot_id)).map(row => ({ spotId: str(row.spot_id), hard: row.hard === true })));
  }
  return { slots, extras, spots };
}

/** The levels a session shows, whether it asks for colleagues, and what its easy and hard boards draw from. */
function gameOf(bank: Bank, sessionId: string): { levels: Slot[]; person: boolean; pool: GtsPool } {
  const own = bank.slots.get(sessionId) ?? [];
  const personAt = (slot: Slot) => bank.spots.get(slot.spotId ?? "")?.person === true;
  const pool: GtsPool = { easy: [], hard: [] };
  for (const slot of own) if (slot.spotId && usable(bank.spots.get(slot.spotId))) pool[isHard(slot.grid) ? "hard" : "easy"].push(slot.spotId);
  for (const { spotId, hard } of bank.extras.get(sessionId) ?? []) {
    const spot = bank.spots.get(spotId);
    if (usable(spot) && spot.active) pool[hard ? "hard" : "easy"].push(spotId);
  }
  return { levels: gtsShownLevels(own, slot => ({ person: personAt(slot), filled: slot.spotId !== null })), person: own.some(personAt), pool };
}

/** The person's seat in the train there, where the games are played; empty without one. */
async function trainSeat(employeeId: string): Promise<string> {
  const [trips, seats] = await Promise.all([listTrips("berangkat"), seatsOf(employeeId)]);
  const trains = new Set(trips.data.filter(trip => trip.kind === "kereta").map(trip => trip.id));
  return seats.data.find(seat => trains.has(seat.tripId) && seatPlace(seat.seat))?.seat ?? "";
}

/** The question of each level for one person: the started ones as saved, the others by seat. */
function questionsFor(sessionId: string, employeeId: string, seat: string, game: ReturnType<typeof gameOf>, attempts: Row[], spots: Bank["spots"]): Map<number, string> {
  const taken = new Map(attempts.filter(row => row.session_id === sessionId && spots.has(str(row.spot_id))).map(row => [num(row.level), str(row.spot_id)]));
  return assignQuestions({ sessionId, employeeId, seat, levels: game.levels, pool: game.pool, taken });
}

/** What the phone gets of a question: never the answer. */
async function questionView(id: string, spot: Spot): Promise<GtsQuestion> {
  return { id, imageUrl: await imageUrl(spot.imageKey), person: spot.person, ...(spot.person ? askFor(spot) : {}), options: spot.person ? [] : gtsOptions(spot.name, spot.distractors) };
}

/** The names of a saved answer to a colleagues' photo. */
function savedNames(value: string): GtsNameAnswer[] {
  try {
    const rows = JSON.parse(value) as unknown;
    if (Array.isArray(rows)) return rows.map(row => ({ typed: str((row as Row).typed), score: num((row as Row).score) as NameScore }));
  } catch { /* not a list */ }
  return [{ typed: value, score: 0 }];
}

function attemptOf(row: Row | undefined, spot: Spot | undefined): GtsAttemptView | null {
  if (!row) return null;
  const done = row.guessed_spot != null;
  const attempt = { started: true, done, guessed: strOrNull(row.guessed_spot), correct: row.guess_correct === true, points: num(row.points), answer: done ? spot?.name ?? "" : null };
  if (!done || !spot?.person) return attempt;
  const names = savedNames(str(row.guessed_spot));
  return { ...attempt, guessed: listNames(names.map(name => name.typed)), names, answer: listNames(spot.people) };
}

/** The colleagues in the photo by the spot's names (nama lengkap, or the nama panggilan), and everyone else at work. */
async function namesFor(spot: Spot): Promise<{ people: PersonName[]; others: PersonName[] }> {
  const everyone = [...(await mainWamPeople()).values()];
  const shown = new Set<(typeof everyone)[number]>();
  const people = spot.people.map((name): PersonName => {
    const wanted = plainName(name);
    const byFull = everyone.filter(person => plainName(person.fullName) === wanted);
    const found = byFull.length ? byFull : everyone.filter(person => person.active && plainName(person.name) === wanted);
    found.forEach(person => shown.add(person));
    // Two people with that nama panggilan: nobody can say which one is meant, so only the name as written counts.
    return found.length === 1 ? { fullName: found[0].fullName, nickname: found[0].name } : { fullName: name };
  });
  return { people, others: everyone.filter(person => person.active && !shown.has(person)).map(person => ({ fullName: person.fullName, nickname: person.name })) };
}

/** What a colleagues' photo asks for: how many names, and the panitia's own example unless it names one of them. */
function askFor(spot: Spot): { people: number; example?: string } {
  const own = spot.distractors[0] ?? "";
  return { people: spot.people.length, ...(own && !exampleTells(own, spot.people) ? { example: own } : {}) };
}

/** The person's kelompok as saved (mw_group_members), whatever is published: the id the Klasemen counts by. */
async function groupIdOf(employeeId: string): Promise<string | null> {
  const { data, error } = await db().from("mw_group_members").select("group_id").eq("employee_id", employeeId).maybeSingle();
  if (error) mwFail(error);
  return strOrNull((data as Row | null)?.group_id);
}

/* ── Peserta ──────────────────────────────────────────────────────────────────────────────────── */

/** The sessions, their levels and this person's tries. Mode demo with no session saved: the sample. */
export async function loadGts(context: MainWamContext, now = new Date()): Promise<GtsView> {
  const { viewer } = context;
  const group = viewer.group ? { number: viewer.group.number, name: viewer.group.name } : null;
  const sessionsR = await db().from("mw_gts_sessions").select(SESSION_COLUMNS).order("sort").limit(50);
  if (sessionsR.error && mwMissing(sessionsR.error)) return { sample: false, migrated: false, group, canPlay: false, points: 0, sessions: [] };
  const sessions = readRows(sessionsR);
  if (!sessions.length && (await demoOn())) return sampleGtsView(group);
  if (!sessions.length) return { sample: false, migrated: true, group, canPlay: false, points: 0, sessions: [] };

  const ids = sessions.map(row => str(row.id));
  const [attemptsR, groupId, seat] = await Promise.all([
    readNewColumns(columns => db().from("mw_gts_attempts").select(columns).eq("employee_id", viewer.id).limit(100), ATTEMPT_COLUMNS, "spot_id"),
    groupIdOf(viewer.id),
    trainSeat(viewer.id),
  ]);
  const attempts = readRows(attemptsR);
  const bank = await readBank(ids, attempts.map(row => str(row.spot_id)));

  const views = await Promise.all(sessions.map(async row => {
    const id = str(row.id);
    const open = sessionOpen(row, now);
    const game = gameOf(bank, id);
    const questions = questionsFor(id, viewer.id, seat, game, attempts, bank.spots);
    const levels = await Promise.all(game.levels.map(async slot => {
      const question = questions.get(slot.level) ?? null;
      const spot = question ? bank.spots.get(question) : undefined;
      const attempt = attemptOf(attempts.find(item => item.session_id === id && num(item.level) === slot.level), spot);
      // The photo and the choices go out while the session is open (or once this level is answered), never before.
      const shown = question && spot && (open || attempt?.done === true) ? await questionView(question, spot) : null;
      return {
        level: slot.level, label: levelLabel(slot.level), grid: slot.grid, targetSec: slot.targetSec,
        pointsFast: slot.pointsFast, pointsSlow: slot.pointsSlow, guessBonus: slot.guessBonus,
        question,
        imageUrl: shown?.imageUrl ?? null,
        ready: usable(spot),
        person: spot ? spot.person : game.person,
        ...(shown?.people ? { people: shown.people, ...(shown.example ? { example: shown.example } : {}) } : {}),
        options: shown?.options ?? [],
        attempt,
      };
    }));
    return { id, title: gtsGameName(str(row.title), game.person), status: (str(row.status) || "belum") as GameStatus, open, window: windowOf(strOrNull(row.opens_at), strOrNull(row.closes_at)), levels };
  }));

  return {
    sample: false,
    migrated: true,
    group,
    canPlay: groupId !== null && !isNavigator(viewer),
    points: attempts.reduce((sum, row) => sum + num(row.points), 0),
    sessions: views,
  };
}

/** A level already answered: its saved result, never scored again. A phone that lost the first answer (no signal on the train) sends the guess again and gets this. */
function answered(row: Row, spot: Spot): GtsPlayResult {
  return { attempt: attemptOf(row, spot)!, durationSec: null, message: "Tingkat ini sudah dijawab. Hasil pertamamu yang dihitung." };
}

/** `question` comes with a start: the one saved for this level, whatever the phone showed before. */
export type GtsPlayResult = { attempt: GtsAttemptView; durationSec: number | null; message: string; question?: GtsQuestion };

/**
 * Start a level or give its one guess. Everything that decides the points is read here: the session
 * must be open, the slot must have a spot with a photo, the person must be in a kelompok; the time is
 * the server's (from the row's created_at to now).
 */
export async function playGts(context: MainWamContext, input: GtsPlayInput, now = new Date()): Promise<GtsPlayResult> {
  const { viewer } = context;
  if (isNavigator(viewer)) throw notFound();

  const [sessionR, attemptsR, groupId, seat] = await Promise.all([
    db().from("mw_gts_sessions").select("id,status,opens_at,closes_at").eq("id", input.sessionId).maybeSingle(),
    readNewColumns(columns => db().from("mw_gts_attempts").select(columns).eq("session_id", input.sessionId).eq("employee_id", viewer.id).limit(20), ATTEMPT_COLUMNS, "spot_id"),
    groupIdOf(viewer.id),
    trainSeat(viewer.id),
  ]);
  if (sessionR.error) mwFail(sessionR.error);
  const attempts = readRows(attemptsR);
  const session = sessionR.data as Row | null;
  if (!session) throw new ServiceError(404, "Sesi Guess the Spot tidak ditemukan. Muat ulang halaman.");
  if (!groupId) throw new ServiceError(403, "Guess the Spot dimainkan oleh anggota kelompok. Hubungi panitia bila kelompokmu belum tercatat.");
  if (!sessionOpen(session, now)) throw new ServiceError(409, NOT_OPEN);
  const bank = await readBank([input.sessionId], attempts.map(row => str(row.spot_id)));
  const game = gameOf(bank, input.sessionId);
  const slot = game.levels.find(item => item.level === input.level);
  const spotId = questionsFor(input.sessionId, viewer.id, seat, game, attempts, bank.spots).get(input.level);
  const spot = spotId ? bank.spots.get(spotId) : undefined;
  if (!slot || !spotId || !usable(spot)) throw new ServiceError(409, NOT_READY);

  const mine = () => db().from("mw_gts_attempts").select(attemptsR.fresh ? `${ATTEMPT_COLUMNS},spot_id` : ATTEMPT_COLUMNS)
    .eq("session_id", input.sessionId).eq("level", input.level).eq("employee_id", viewer.id).maybeSingle();

  if (input.action === "mulai") {
    // An existing row stays as it is: starting again does not restart the clock, nor change the question.
    const insert = await db().from("mw_gts_attempts").upsert(
      { session_id: input.sessionId, level: input.level, employee_id: viewer.id, group_id: groupId, ...(attemptsR.fresh ? { spot_id: spotId } : {}) },
      { onConflict: "session_id,level,employee_id", ignoreDuplicates: true },
    );
    if (insert.error) mwFail(insert.error);
    const read = await mine();
    if (read.error) mwFail(read.error);
    const row = (read.data as Row | null) ?? undefined;
    // Two phones at the same moment: the first one's question is the one that was saved.
    const savedId = bank.spots.has(str(row?.spot_id)) ? str(row?.spot_id) : spotId;
    const saved = bank.spots.get(savedId) ?? spot;
    const attempt = attemptOf(row, saved) ?? { started: true, done: false, guessed: null, correct: false, points: 0, answer: null };
    return { attempt, durationSec: null, message: attempt.done ? "Tingkat ini sudah dijawab." : "Waktu berjalan. Susun fotonya.", question: await questionView(savedId, saved) };
  }

  const options = spot.person ? [] : gtsOptions(spot.name, spot.distractors);
  const typed = (Array.isArray(input.guess) ? input.guess : [input.guess]).filter(name => plainName(name));
  const choice = typeof input.guess === "string" ? input.guess : "";
  if (spot.person && (!typed.length || typed.some(name => name.length > GUESS_NAME_MAX))) throw new ServiceError(422, `Tulis nama orangnya, paling panjang ${GUESS_NAME_MAX} huruf.`);
  if (typed.length > spot.people.length && spot.person) throw new ServiceError(422, `Hanya ada ${spot.people.length} orang di foto ini. Muat ulang halaman.`);
  if (!spot.person && !options.some(option => gtsGuessRight(choice, option))) throw new ServiceError(422, "Pilihan jawaban tidak dikenali. Muat ulang halaman.");
  const found = await mine();
  if (found.error) mwFail(found.error);
  const row = found.data as Row | null;
  if (!row) throw new ServiceError(409, "Mulai tingkat ini dulu sebelum menebak.");
  if (row.guessed_spot != null) return answered(row, spot);

  const started = Date.parse(str(row.created_at));
  const durationSec = Number.isFinite(started) ? Math.max(0, Math.floor((now.getTime() - started) / 1000)) : slot.targetSec + 1;
  let scores: NameScore[] = [];
  if (spot.person) {
    const { people, others } = await namesFor(spot);
    scores = await scoreNames(typed, people, others);
  }
  const names = typed.map((name, index): GtsNameAnswer => ({ typed: name, score: scores[index] ?? 0 }));
  const correct = spot.person ? scores.filter(nameRight).length === spot.people.length : gtsGuessRight(choice, spot.name);
  const points = gtsPoints(slot, durationSec, spot.person ? namesShare(scores, spot.people.length) : correct);
  const saved = await db().from("mw_gts_attempts")
    .update({ duration_sec: durationSec, guessed_spot: spot.person ? JSON.stringify(names) : choice, guess_correct: correct, points, group_id: groupId })
    .eq("id", str(row.id)).is("guessed_spot", null).select("id");
  if (saved.error) mwFail(saved.error);
  if (!((saved.data as unknown[] | null) ?? []).length) {
    // Another send of the same guess was saved in between.
    const again = await mine();
    if (again.error) mwFail(again.error);
    const kept = again.data as Row | null;
    if (kept?.guessed_spot != null) return answered(kept, spot);
    throw new ServiceError(409, "Tebakanmu belum tersimpan. Coba lagi.");
  }
  return {
    attempt: { started: true, done: true, correct, points, ...(spot.person ? { guessed: listNames(typed), names, answer: listNames(spot.people) } : { guessed: choice, answer: spot.name }) },
    durationSec,
    message: spot.person ? gtsNameText(scores, spot.people.length, points) : correct ? `Benar, +${points} poin` : `Kurang tepat, +${points} poin susun`,
  };
}

/* ── Panitia ──────────────────────────────────────────────────────────────────────────────────── */

/** Every session with its slots and each kelompok's progress. Mode demo with no session saved: the sample. */
export async function loadGtsControl(now = new Date()): Promise<GtsControlView> {
  const sessionsR = await db().from("mw_gts_sessions").select(SESSION_COLUMNS).order("sort").limit(50);
  if (sessionsR.error && mwMissing(sessionsR.error)) return { sample: false, migrated: false, sessions: [] };
  const sessions = readRows(sessionsR);
  if (!sessions.length && (await demoOn())) return sampleGtsControlView();
  if (!sessions.length) return { sample: false, migrated: true, sessions: [] };

  const ids = sessions.map(row => str(row.id));
  const [bank, attemptsR, groupsRead] = await Promise.all([
    readBank(ids),
    readAllPages<Row>((from, to) => db().from("mw_gts_attempts").select("session_id,level,employee_id,group_id,guessed_spot,points").in("session_id", ids).order("id").range(from, to)),
    listGroupsReal(),
  ]);
  const attempts = readRows(attemptsR);
  const { spots } = bank;
  const answerOf = (spot: Spot | undefined) => (spot?.person ? listNames(spot.people) : spot?.name) || null;
  const groups = groupsRead.data;

  return {
    sample: false,
    migrated: true,
    sessions: sessions.map(row => {
      const id = str(row.id);
      const own = attempts.filter(item => item.session_id === id);
      const slots = bank.slots.get(id) ?? [];
      const inPlay = [
        ...slots.flatMap(slot => (slot.spotId ? [{ id: slot.spotId, hard: isHard(slot.grid) }] : [])),
        ...(bank.extras.get(id) ?? []).filter(item => spots.get(item.spotId)?.active).map(item => ({ id: item.spotId, hard: item.hard })),
      ];
      return {
        id,
        title: gtsGameName(str(row.title), gameOf(bank, id).person),
        status: (str(row.status) || "belum") as GameStatus,
        open: sessionOpen(row, now),
        // A closing time already past while still open means "until it is closed by hand".
        closesAt: sessionOpen(row, now) && Date.parse(str(row.closes_at)) > now.getTime() ? strOrNull(row.closes_at) : null,
        window: windowOf(strOrNull(row.opens_at), strOrNull(row.closes_at)),
        levels: slots.map(slot => {
          const spot = slot.spotId ? spots.get(slot.spotId) : undefined;
          return { level: slot.level, label: levelLabel(slot.level), grid: slot.grid, spot: answerOf(spot), hasPhoto: Boolean(spot?.imageKey), person: spot?.person === true };
        }),
        questions: inPlay.map(item => ({ ...item, name: answerOf(spots.get(item.id)) ?? "", hasPhoto: Boolean(spots.get(item.id)?.imageKey) })),
        groups: groups.map(group => {
          const theirs = own.filter(item => str(item.group_id) === group.id);
          const done = theirs.filter(item => item.guessed_spot != null);
          return {
            id: group.id, number: group.number, name: group.name, members: group.members.length,
            players: new Set(done.map(item => str(item.employee_id))).size,
            levelsDone: done.length,
            points: teamAverage(theirs.reduce((sum, item) => sum + num(item.points), 0), group.members.length),
          };
        }),
      };
    }),
  };
}

/** Buka 1 jam, +15 menit, Tutup dan simpan; the answer is the whole view again. */
export async function controlGts(input: GtsControlInput, now = new Date()): Promise<{ view: GtsControlView; message: string }> {
  const { data, error } = await db().from("mw_gts_sessions").select("id,title,status,opens_at,closes_at").eq("id", input.id).maybeSingle();
  if (error) mwFail(error);
  const row = data as Row | null;
  if (!row) throw new ServiceError(404, "Sesi Guess the Spot tidak ditemukan. Muat ulang halaman.");
  const at = (minutes: number, from = now) => new Date(from.getTime() + minutes * 60_000).toISOString();

  let values: Row;
  let message: (game: string) => string;
  if (input.action === "buka") {
    values = { status: "dibuka", opens_at: now.toISOString(), closes_at: at(GTS_OPEN_MINUTES) };
    message = game => `${game} dibuka 1 jam`;
  } else if (input.action === "tambah") {
    if (str(row.status) !== "dibuka") throw new ServiceError(409, "Sesi ini tidak sedang dibuka.");
    const closes = Date.parse(str(row.closes_at));
    const opens = Date.parse(str(row.opens_at));
    const base = Number.isFinite(closes) && closes > now.getTime() && (!Number.isFinite(opens) || closes > opens) ? new Date(closes) : now;
    values = { closes_at: at(GTS_EXTRA_MINUTES, base) };
    message = () => `Ditambah ${GTS_EXTRA_MINUTES} menit`;
  } else {
    values = { status: "selesai", closes_at: now.toISOString() };
    message = game => `${game} ditutup`;
  }
  const saved = await db().from("mw_gts_sessions").update(values).eq("id", input.id);
  if (saved.error) mwFail(saved.error);
  const view = await loadGtsControl(now);
  const title = view.sessions.find(session => session.id === input.id)?.title ?? "Game";
  // Buka on a game that is still open only moves its closing time: no second note.
  if (input.action === "buka" && !sessionOpen(row, now)) {
    await noteGameOpened({ game: "guess-the-spot", id: input.id, title, body: "Terbuka 1 jam. Ketuk untuk main.", minutes: GTS_OPEN_MINUTES });
  }
  return { view, message: message(title) };
}
