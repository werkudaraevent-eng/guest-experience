import "server-only";
import { levelLabel, type GameStatus } from "@/lib/main-wam/admin/game-data";
import { closingOf, CLUE_COUNT, cluePoints, cluesIn, cluesReady, playNote, writtenClues, type Closing, type StoredClue } from "@/lib/main-wam/gts-clue";
import { GUESS_NAME_MAX, plainName, type NameScore, type PersonName } from "@/lib/main-wam/gts-nama";
import {
  GTS_EXTRA_MINUTES,
  gtsGameName,
  gtsGuessRight,
  gtsOptions,
  gtsPoints,
  gtsSessionOpen,
  gtsShownLevels,
  openFor,
  sampleGtsControlView,
  sampleGtsView,
  type GtsAttemptView,
  type GtsControlInput,
  type GtsControlView,
  type GtsPlayer,
  type GtsPlayInput,
  type GtsQuestion,
  type GtsView,
} from "@/lib/main-wam/gts";
import { assignQuestions, isHard, seatPlace, type GtsPool } from "@/lib/main-wam/gts-soal";
import { teamAverage } from "@/lib/main-wam/klasemen";
import { isNavigator } from "@/lib/main-wam/navigator";
import { scoreName } from "../ai/tugas/nilai-nama";
import { ServiceError } from "../config";
import { readAllPages } from "../postgrest";
import { isR2Configured, presignDownload } from "../r2";
import { sharedRead } from "../shared-read";
import { createPrivilegedClient } from "../supabase/admin";
import { demoOn } from "./demo";
import { readNewColumns } from "./kolom-baru";
import { mwFail, mwMissing, type DbError } from "./errors";
import { noteGameOpened } from "./game-notes";
import type { MainWamContext } from "./gate";
import { gameIsOpen, refuseControlWhileLocked } from "./kunci";
import { mainWamPeople } from "./people";
import { listGroupsReal, listTrips, seatsOf } from "./read";

/*
 * Guess the Spot on the server (migration 202612190003). The participant starts a level (a row in
 * mw_gts_attempts, its created_at is the clock) and gives one guess; the server works out the time,
 * whether the guess is right and the points from the slot (points_fast within target_sec, points_slow
 * after, guess_bonus for a right guess), and writes group_id with them, the two columns the Klasemen
 * sums (klasemen.ts). The unique (session_id, level, employee_id) keeps it one try per level.
 * A colleague (spot kategori "teman") is guessed from one to five clues instead (migration 202612280050): the server keeps
 * how many a person has opened (mw_gts_attempts.clues), scores the typed name (nilai-nama.ts) and saves the last one in
 * guessed_spot with its score as JSON. The face and the name go out only once the turn is over.
 * Photos and choices of a session go out only while it is open. Panitia open and close a session (status, opens_at,
 * closes_at) or it opens by itself at auto_open_at; it closes when the train arrives (closingOf).
 */

const db = () => createPrivilegedClient();
type Row = Record<string, unknown>;
const str = (value: unknown) => (typeof value === "string" ? value : "");
const num = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const strOrNull = (value: unknown) => str(value) || null;

const SESSION_COLUMNS = "id,title,sort,status,opens_at,closes_at";
const SESSION_NEW = "auto_open_at,play_note";
const SLOT_COLUMNS = "session_id,level,spot_id,grid_size,target_sec,points_fast,points_slow,guess_bonus";

const notFound = () => new ServiceError(404, "Halaman tidak ditemukan.");
const NOT_OPEN = "Sesi ini belum dibuka atau sudah ditutup.";
const SPOT_COLUMNS = "id,name,category,image_key,distractors,active";
const ATTEMPT_COLUMNS = "id,session_id,level,created_at,duration_sec,guessed_spot,guess_correct,points";
const ATTEMPT_NEW = "spot_id,clues";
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

type Slot = { level: number; spotId: string | null; grid: number; targetSec: number; pointsFast: number; pointsSlow: number; guessBonus: number };
const slotOf = (row: Row): Slot => ({
  level: num(row.level), spotId: strOrNull(row.spot_id), grid: num(row.grid_size, 4), targetSec: num(row.target_sec, 60),
  pointsFast: num(row.points_fast), pointsSlow: num(row.points_slow), guessBonus: num(row.guess_bonus),
});
type Spot = { active: boolean; name: string; person: boolean; clues: StoredClue[]; imageKey: string | null; distractors: string[] };
const spotOf = (row: Row): Spot => ({
  active: row.active !== false,
  name: str(row.name), person: row.category === "teman", clues: writtenClues(cluesIn(row.clues)), imageKey: strOrNull(row.image_key),
  distractors: Array.isArray(row.distractors) ? (row.distractors as unknown[]).map(str).filter(Boolean) : [],
});
const sessionOpen = (row: Row, now: Date) => gtsSessionOpen({ status: str(row.status), opensAt: strOrNull(row.opens_at), closesAt: strOrNull(row.closes_at) }, now);

/* ── Bank soal ────────────────────────────────────────────────────────────────────────────────── */

type Bank = { slots: Map<string, Slot[]>; extras: Map<string, { spotId: string; hard: boolean }[]>; spots: Map<string, Spot> };
/** A place needs its photo, a colleague only a written clue (pemilik, 29 Des 2026: "sudah cukup walaupun tanpa foto", "fleksibel bisa 2 saja"). */
const usable = (spot: Spot | undefined): spot is Spot => Boolean(spot?.name && (spot.person ? cluesReady(spot.clues) : spot.imageKey));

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
  if (spotIds.length) for (const row of readRows(await readNewColumns(columns => db().from("mw_gts_spots").select(columns).in("id", spotIds), SPOT_COLUMNS, "clues"))) spots.set(str(row.id), spotOf(row));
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

/** The levels a session shows, whether it asks for colleagues, and what its boards draw from. */
function gameOf(bank: Bank, sessionId: string): { levels: Slot[]; person: boolean; pool: GtsPool } {
  const own = bank.slots.get(sessionId) ?? [];
  const personAt = (slot: Slot) => bank.spots.get(slot.spotId ?? "")?.person === true;
  const person = own.some(personAt);
  const pool: GtsPool = { easy: [], hard: [] };
  // Clues have no easy and hard boards: everyone draws from all the colleagues.
  const add = (id: string, hard: boolean) => pool[hard && !person ? "hard" : "easy"].push(id);
  for (const slot of own) {
    const spot = bank.spots.get(slot.spotId ?? "");
    // A colleague taken out of the game ("Tidak dimainkan") leaves the slot to the others.
    if (usable(spot) && (spot.active || !spot.person)) add(slot.spotId!, isHard(slot.grid));
  }
  for (const { spotId, hard } of bank.extras.get(sessionId) ?? []) {
    const spot = bank.spots.get(spotId);
    if (usable(spot) && spot.active) add(spotId, hard);
  }
  return { levels: gtsShownLevels(own, slot => ({ person: personAt(slot), filled: slot.spotId !== null })), person, pool };
}

/** The person's seat in the train there, where the games are played; empty without one. */
async function trainSeat(employeeId: string): Promise<string> {
  const [trips, seats] = await Promise.all([listTrips("berangkat"), seatsOf(employeeId)]);
  const trains = new Set(trips.data.filter(trip => trip.kind === "kereta").map(trip => trip.id));
  return seats.data.find(seat => trains.has(seat.tripId) && seatPlace(seat.seat))?.seat ?? "";
}

type Player = { id: string; name: string; fullName: string };

/** The question of each level for one person: the started ones as saved, the others by seat. Nobody is asked to guess themselves. */
function questionsFor(sessionId: string, player: Player, seat: string, game: ReturnType<typeof gameOf>, attempts: Row[], spots: Bank["spots"]): Map<number, string> {
  const taken = new Map(attempts.filter(row => row.session_id === sessionId && spots.has(str(row.spot_id))).map(row => [num(row.level), str(row.spot_id)]));
  const own = new Set([player.fullName, player.name].map(plainName).filter(Boolean));
  const skip = game.person ? game.pool.easy.filter(id => own.has(plainName(spots.get(id)?.name ?? ""))) : [];
  return assignQuestions({ sessionId, employeeId: player.id, seat, skip, levels: game.person ? game.levels.map(({ level }) => ({ level, grid: 0 })) : game.levels, pool: game.pool, taken });
}

/** Clues opened in this try; 1 before the migration. */
const openIn = (row: Row | undefined) => Math.min(CLUE_COUNT, Math.max(1, num(row?.clues, 1)));
/** How many clues this colleague has; a turn that is on when the panitia take them all away still has one. */
const clueCount = (spot: Spot) => Math.max(1, spot.clues.length);

/** What the phone gets of a question: never the answer. A colleague: the open clues, and the face once the turn is over. */
async function questionView(id: string, spot: Spot, row: Row | undefined): Promise<GtsQuestion> {
  if (!spot.person) return { id, imageUrl: await imageUrl(spot.imageKey), person: false, options: gtsOptions(spot.name, spot.distractors) };
  const base = { id, imageUrl: null, person: true, options: [], clueCount: clueCount(spot) };
  if (!row) return base;
  if (row.guessed_spot != null) return { ...base, imageUrl: await imageUrl(spot.imageKey) };
  return { ...base, clues: await Promise.all(spot.clues.slice(0, openIn(row)).map(async clue => ({ text: clue.text, imageUrl: await imageUrl(clue.key) }))) };
}

/** The last name typed for a colleague, as saved. */
function savedName(value: string): { typed: string; score: NameScore } {
  try {
    const [last] = JSON.parse(value) as Row[];
    if (last) return { typed: str(last.typed), score: num(last.score) as NameScore };
  } catch { /* not a list */ }
  return { typed: value, score: 0 };
}

function attemptOf(row: Row | undefined, spot: Spot | undefined): GtsAttemptView | null {
  if (!row) return null;
  const done = row.guessed_spot != null;
  const attempt = { started: true, done, guessed: strOrNull(row.guessed_spot), correct: row.guess_correct === true, points: num(row.points), answer: done ? spot?.name ?? "" : null };
  if (!done || !spot?.person) return attempt;
  const { typed, score } = savedName(str(row.guessed_spot));
  return { ...attempt, guessed: typed, clue: openIn(row), score };
}

/** The colleague by the spot's name (nama lengkap, or the nama panggilan), and everyone else at work. */
async function namesFor(spot: Spot): Promise<{ person: PersonName; others: PersonName[] }> {
  const everyone = [...(await mainWamPeople()).values()];
  const wanted = plainName(spot.name);
  const byFull = everyone.filter(person => plainName(person.fullName) === wanted);
  const found = byFull.length ? byFull : everyone.filter(person => person.active && plainName(person.name) === wanted);
  return {
    // Two people with that nama panggilan: nobody can say which one is meant, so only the name as written counts.
    person: found.length === 1 ? { fullName: found[0].fullName, nickname: found[0].name } : { fullName: spot.name },
    others: everyone.filter(person => person.active && !found.includes(person)).map(person => ({ fullName: person.fullName, nickname: person.name })),
  };
}

/** The person's kelompok as saved (mw_group_members), whatever is published: the id the Klasemen counts by. */
async function groupIdOf(employeeId: string): Promise<string | null> {
  const { data, error } = await db().from("mw_group_members").select("group_id").eq("employee_id", employeeId).maybeSingle();
  if (error) mwFail(error);
  return strOrNull((data as Row | null)?.group_id);
}

/* ── Peserta ──────────────────────────────────────────────────────────────────────────────────── */

/** When a game opened now closes: when the train there arrives, by the ticket in Perjalanan. */
const closingNow = async (now: Date): Promise<Closing> => closingOf((await listTrips("berangkat")).data, now);
/** Every session; opens the ones whose time has come first. */
async function readSessions(now: Date): Promise<{ rows: Row[]; missing: boolean }> {
  const read = () => readNewColumns(columns => db().from("mw_gts_sessions").select(columns).order("sort").limit(50), SESSION_COLUMNS, SESSION_NEW);
  const result = await read();
  if (result.error && mwMissing(result.error)) return { rows: [], missing: true };
  const rows = readRows(result);
  return { rows: (await openDue(rows, now)) ? readRows(await read()) : rows, missing: false };
}

/** The sessions, their levels and this person's tries. Mode demo with no session saved: the sample. */
export async function loadGts(context: MainWamContext, now = new Date()): Promise<GtsView> {
  const { viewer } = context;
  const group = viewer.group ? { number: viewer.group.number, name: viewer.group.name } : null;
  const { rows: sessions, missing } = await readSessions(now);
  if (missing) return { sample: false, migrated: false, group, canPlay: false, points: 0, sessions: [] };
  if (!sessions.length && (await demoOn())) return sampleGtsView(group);
  if (!sessions.length) return { sample: false, migrated: true, group, canPlay: false, points: 0, sessions: [] };

  const ids = sessions.map(row => str(row.id));
  const [attemptsR, groupId, seat, closing] = await Promise.all([
    readNewColumns(columns => db().from("mw_gts_attempts").select(columns).eq("employee_id", viewer.id).limit(100), ATTEMPT_COLUMNS, ATTEMPT_NEW),
    groupIdOf(viewer.id),
    trainSeat(viewer.id),
    closingNow(now),
  ]);
  const attempts = readRows(attemptsR);
  const bank = await readBank(ids, attempts.map(row => str(row.spot_id)));

  const views = await Promise.all(sessions.map(async row => {
    const id = str(row.id);
    const open = sessionOpen(row, now);
    const game = gameOf(bank, id);
    const questions = questionsFor(id, viewer, seat, game, attempts, bank.spots);
    const levels = await Promise.all(game.levels.map(async slot => {
      const question = questions.get(slot.level) ?? null;
      const spot = question ? bank.spots.get(question) : undefined;
      const row = attempts.find(item => item.session_id === id && num(item.level) === slot.level);
      const attempt = attemptOf(row, spot);
      // The photo and the choices go out while the session is open (or once this level is answered), never before.
      const shown = question && spot && (open || attempt?.done === true) ? await questionView(question, spot, row) : null;
      return {
        level: slot.level, label: levelLabel(slot.level), grid: slot.grid, targetSec: slot.targetSec,
        pointsFast: slot.pointsFast, pointsSlow: slot.pointsSlow, guessBonus: slot.guessBonus,
        question,
        imageUrl: shown?.imageUrl ?? null,
        ready: usable(spot) || (game.person && attempt !== null),
        person: spot ? spot.person : game.person,
        ...(shown?.clues ? { clues: shown.clues } : {}),
        ...(spot?.person ? { clueCount: clueCount(spot) } : {}),
        options: shown?.options ?? [],
        attempt,
      };
    }));
    return {
      id, title: gtsGameName(str(row.title), game.person), status: (str(row.status) || "belum") as GameStatus, open, person: game.person,
      note: playNote(str(row.play_note), game.person),
      untilArrival: open && closing.arrival && Date.parse(str(row.closes_at)) >= Date.parse(closing.at),
      // A colleague without a clue is left out, not shown as an empty turn.
      levels: game.person ? levels.filter(level => level.ready) : levels,
    };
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

/** `question` comes with a start and with every step of a colleague's turn: what is saved for this level, whatever the phone showed before. */
export type GtsPlayResult = { attempt: GtsAttemptView; durationSec: number | null; message: string; question?: GtsQuestion };

const ANSWERED = "Tingkat ini sudah dijawab. Hasil pertamamu yang dihitung.";
/** A level already answered: its saved result, never scored again. A phone that lost the first answer (no signal on the train) sends the guess again and gets this. */
async function answered(row: Row, spotId: string, spot: Spot): Promise<GtsPlayResult> {
  return { attempt: attemptOf(row, spot)!, durationSec: null, message: ANSWERED, ...(spot.person ? { question: await questionView(spotId, spot, row) } : {}) };
}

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
    readNewColumns(columns => db().from("mw_gts_attempts").select(columns).eq("session_id", input.sessionId).eq("employee_id", viewer.id).limit(20), ATTEMPT_COLUMNS, ATTEMPT_NEW),
    groupIdOf(viewer.id),
    trainSeat(viewer.id),
  ]);
  if (sessionR.error) mwFail(sessionR.error);
  const attempts = readRows(attemptsR);
  const session = sessionR.data as Row | null;
  if (!session) throw new ServiceError(404, "Game tidak ditemukan. Muat ulang halaman.");
  if (!groupId) throw new ServiceError(403, "Game ini dimainkan oleh anggota kelompok. Hubungi panitia bila kelompokmu belum tercatat.");
  if (!sessionOpen(session, now)) throw new ServiceError(409, NOT_OPEN);
  const bank = await readBank([input.sessionId], attempts.map(row => str(row.spot_id)));
  const game = gameOf(bank, input.sessionId);
  const slot = game.levels.find(item => item.level === input.level);
  const spotId = questionsFor(input.sessionId, viewer, seat, game, attempts, bank.spots).get(input.level);
  const spot = spotId ? bank.spots.get(spotId) : undefined;
  // A turn that was started goes on with the clues it has, also when the panitia are changing them.
  const begun = attempts.some(row => num(row.level) === input.level);
  const ready: boolean = usable(spot);
  if (!slot || !spotId || !spot || !(ready || (spot.person && begun))) throw new ServiceError(409, NOT_READY);

  const mine = () => db().from("mw_gts_attempts").select(attemptsR.fresh ? `${ATTEMPT_COLUMNS},${ATTEMPT_NEW}` : ATTEMPT_COLUMNS)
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
    return { attempt, durationSec: null, message: attempt.done ? "Tingkat ini sudah dijawab." : saved.person ? "Clue pertama terbuka." : "Waktu berjalan. Susun fotonya.", question: await questionView(savedId, saved, row ?? {}) };
  }

  if (!spot.person && input.action !== "tebak") throw new ServiceError(422, "Permintaan tidak dikenali. Muat ulang halaman.");
  const guess = input.action === "tebak" ? input.guess : "";
  if (input.action === "tebak" && spot.person && (!plainName(guess) || guess.length > GUESS_NAME_MAX)) throw new ServiceError(422, `Tulis namanya, paling panjang ${GUESS_NAME_MAX} huruf.`);
  if (!spot.person && !gtsOptions(spot.name, spot.distractors).some(option => gtsGuessRight(guess, option))) throw new ServiceError(422, "Pilihan jawaban tidak dikenali. Muat ulang halaman.");
  const found = await mine();
  if (found.error) mwFail(found.error);
  const row = found.data as Row | null;
  if (!row) throw new ServiceError(409, "Mulai tingkat ini dulu sebelum menebak.");
  if (row.guessed_spot != null) return answered(row, spotId, spot);

  const started = Date.parse(str(row.created_at));
  const durationSec = Number.isFinite(started) ? Math.max(0, Math.floor((now.getTime() - started) / 1000)) : slot.targetSec + 1;
  /** Ends the level once; another send of the same answer that came first is the one that counts. */
  const finish = async (saved: { guessed: string; correct: boolean; points: number }, message: string): Promise<GtsPlayResult> => {
    const values = { duration_sec: durationSec, guessed_spot: saved.guessed, guess_correct: saved.correct, points: saved.points, group_id: groupId };
    const update = await db().from("mw_gts_attempts").update(values).eq("id", str(row.id)).is("guessed_spot", null).select("id");
    if (update.error) mwFail(update.error);
    if (((update.data as unknown[] | null) ?? []).length) {
      const over = { ...row, ...values };
      return { attempt: attemptOf(over, spot)!, durationSec, message, ...(spot.person ? { question: await questionView(spotId, spot, over) } : {}) };
    }
    const again = await mine();
    if (again.error) mwFail(again.error);
    const kept = again.data as Row | null;
    if (kept?.guessed_spot != null) return answered(kept, spotId, spot);
    throw new ServiceError(409, "Tebakanmu belum tersimpan. Coba lagi.");
  };

  if (!spot.person) {
    const correct = gtsGuessRight(guess, spot.name);
    const points = gtsPoints(slot, durationSec, correct);
    return finish({ guessed: guess, correct, points }, correct ? `Benar, +${points} poin` : `Kurang tepat, +${points} poin susun`);
  }

  // The panitia may have taken clues away since: the turn goes on at the last one there is.
  const all = clueCount(spot), open = Math.min(all, openIn(row));
  const last = (typed: string, score: NameScore) => JSON.stringify([{ typed, score }]);
  const still = async (current: Row, message: string): Promise<GtsPlayResult> => ({ attempt: attemptOf(current, spot)!, durationSec: null, message, question: await questionView(spotId, spot, current) });
  /** One more clue, counted from the last one on the phone: the same request sent twice opens only one. */
  const next = async (message: (clue: number) => string): Promise<GtsPlayResult> => {
    const seen = "clue" in input && input.clue ? input.clue : open;
    if (seen === open && open < all) {
      const update = await db().from("mw_gts_attempts").update({ clues: open + 1 }).eq("id", str(row.id)).eq("clues", open).is("guessed_spot", null).select("id");
      if (update.error) mwFail(update.error);
    }
    const again = await mine();
    if (again.error) mwFail(again.error);
    const current = (again.data as Row | null) ?? row;
    return current.guessed_spot != null ? answered(current, spotId, spot) : still(current, message(Math.min(all, openIn(current))));
  };

  if (input.action === "menyerah") return finish({ guessed: last("", 0), correct: false, points: 0 }, "Belum tertebak");
  if (input.action === "clue") return next(clue => `Clue ${clue} terbuka.`);
  const { person, others } = await namesFor(spot);
  const score = await scoreName(guess, person, others);
  const points = cluePoints(open, score);
  if (points) return finish({ guessed: last(guess, score), correct: true, points }, `Benar, +${points} poin`);
  if (score > 0) return still(row, "Hampir tepat. Cek lagi ejaannya.");
  if (open === all && (input.clue ?? open) === open) return finish({ guessed: last(guess, 0), correct: false, points: 0 }, "Belum tertebak");
  return next(clue => `Bukan ${guess}. Clue ${clue} terbuka.`);
}

/* ── Buka sendiri ─────────────────────────────────────────────────────────────────────────────── */

/**
 * Opens the sessions whose auto_open_at has come and tells everyone; true when one opened. There is no clock on the
 * server: whoever looks first after that time (Beranda, the game, the panitia's screens) opens it, and the update on
 * status "belum" lets only one of them. A game nobody could play yet waits, and one whose time is over stays closed.
 */
async function openDue(sessions: Row[], now: Date): Promise<boolean> {
  const due = sessions.filter(row => str(row.status) === "belum" && str(row.auto_open_at) && Date.parse(str(row.auto_open_at)) <= now.getTime());
  // Kunci game: nobody can get in yet, so it waits and nobody is told.
  if (!due.length || !(await gameIsOpen("guess-the-spot"))) return false;
  const bank = await readBank(due.map(row => str(row.id)));
  let opened = false;
  for (const row of due) {
    const id = str(row.id), at = new Date(str(row.auto_open_at));
    const game = gameOf(bank, id);
    const closing = await closingNow(at);
    if (Date.parse(closing.at) <= now.getTime() || !(game.pool.easy.length + game.pool.hard.length)) continue;
    const claim = await db().from("mw_gts_sessions").update({ status: "dibuka", opens_at: at.toISOString(), closes_at: closing.at, auto_open_at: null }).eq("id", id).eq("status", "belum").select("id");
    if (claim.error) mwFail(claim.error);
    if (!((claim.data as unknown[] | null) ?? []).length) continue;
    opened = true;
    await noteGtsOpened(id, gtsGameName(str(row.title), game.person), closing, now);
  }
  return opened;
}

/** A phone that was off longer than this does not get the note any more. */
const NOTE_MINUTES = 24 * 60;
/** The note to everyone that a game in the train opened. */
export const noteGtsOpened = (id: string, title: string, closing: Closing, now: Date) => noteGameOpened({
  game: "guess-the-spot", id, title, body: `${closing.arrival ? "Terbuka sampai kereta tiba" : "Terbuka 1 jam"}. Ketuk untuk main.`,
  minutes: Math.min(NOTE_MINUTES, Math.max(1, Math.round((Date.parse(closing.at) - now.getTime()) / 60_000))),
});

/** Whether a game's time has come, asked once for everyone who opens Beranda within a few seconds: nearly always none has. */
const anyGameDue = sharedRead(async (): Promise<boolean> => {
  const { data, error } = await db().from("mw_gts_sessions").select("id").eq("status", "belum").lte("auto_open_at", new Date().toISOString()).limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
});
/** For screens that do not show the games themselves (Beranda): a game whose time has come opens. */
export async function openDueGames(now = new Date()): Promise<void> {
  if (!(await anyGameDue().catch(() => true))) return;
  const due = await db().from("mw_gts_sessions").select(`id,title,status,${SESSION_NEW}`).eq("status", "belum").lte("auto_open_at", now.toISOString()).limit(10);
  if (!due.error) await openDue(readRows(due), now);
}

/** What a session is saved with when it opens now, from the panitia's phone or from Admin; `fresh`: the migration ran. */
export async function openingNow(now: Date, fresh: boolean): Promise<{ values: Row; closing: Closing }> {
  const closing = await closingNow(now);
  return { closing, values: { status: "dibuka", opens_at: now.toISOString(), closes_at: closing.at, ...(fresh ? { auto_open_at: null } : {}) } };
}
/** Everyone's seat on the train there; null when it could not be read, so nobody is said to have none. */
async function trainSeats(): Promise<Map<string, string> | null> {
  const trips = await listTrips("berangkat");
  const trains = trips.data.filter(trip => trip.kind === "kereta").map(trip => trip.id);
  if (!trains.length) return null;
  const { data, error } = await db().from("mw_trip_seats").select("trip_id,employee_id,seat").in("trip_id", trains).limit(5000);
  const seats = new Map(((data ?? []) as Row[]).filter(row => seatPlace(str(row.seat))).map(row => [str(row.employee_id), str(row.seat)]));
  return error || !seats.size ? null : seats;
}

/** "Gerbong EKS-4 · Kursi 12C" as "EKS-4 · 12C". */
const shortSeat = (seat: string) => seat.replace(/gerbong\s*/i, "").replace(/kursi\s*/i, "").trim();

/** Coach, row, then across, so the panitia can walk it; no seat comes last. */
function bySeat(a: GtsPlayer, b: GtsPlayer): number {
  if (!a.seat || !b.seat) return Number(!a.seat) - Number(!b.seat) || a.name.localeCompare(b.name, "id");
  return a.seat.localeCompare(b.seat, "id", { numeric: true });
}

/* ── Panitia ──────────────────────────────────────────────────────────────────────────────────── */

/** Every session with its slots and each kelompok's progress. Mode demo with no session saved: the sample. */
export async function loadGtsControl(now = new Date()): Promise<GtsControlView> {
  const { rows: sessions, missing } = await readSessions(now);
  const closing = await closingNow(now);
  if (missing) return { sample: false, migrated: false, closing, sessions: [] };
  if (!sessions.length && (await demoOn())) return sampleGtsControlView();
  if (!sessions.length) return { sample: false, migrated: true, closing, sessions: [] };

  const ids = sessions.map(row => str(row.id));
  const [seats, people, bank, attemptsR, groupsRead] = await Promise.all([
    trainSeats(),
    mainWamPeople(),
    readBank(ids),
    readAllPages<Row>((from, to) => db().from("mw_gts_attempts").select("session_id,level,employee_id,group_id,guessed_spot,points").in("session_id", ids).order("id").range(from, to)),
    listGroupsReal(),
  ]);
  const attempts = readRows(attemptsR);
  const { spots } = bank;
  const groups = groupsRead.data;

  return {
    sample: false,
    migrated: true,
    closing,
    sessions: sessions.map(row => {
      const id = str(row.id);
      const own = attempts.filter(item => item.session_id === id);
      const slots = bank.slots.get(id) ?? [];
      const inPlay = [
        ...slots.flatMap(slot => (slot.spotId ? [{ id: slot.spotId, hard: isHard(slot.grid) }] : [])),
        ...(bank.extras.get(id) ?? []).filter(item => spots.get(item.spotId)?.active).map(item => ({ id: item.spotId, hard: item.hard })),
      ];
      const game = gameOf(bank, id);
      const players = groups.flatMap(group => group.members.map(({ employeeId }): GtsPlayer => {
        const theirs = own.filter(item => str(item.employee_id) === employeeId);
        const done = theirs.filter(item => item.guessed_spot != null).length;
        const person = people.get(employeeId);
        // A bank with fewer photos than levels ends earlier, and one sooner for the colleague who is in it.
        const playable = questionsFor(id, { id: employeeId, name: person?.name ?? "", fullName: person?.fullName ?? "" }, "", game, [], spots).size;
        return {
          id: employeeId, name: person?.fullName || person?.name || "Tanpa nama", group: group.name, seat: seats && shortSeat(seats.get(employeeId) ?? ""),
          state: !theirs.length ? "belum" : done > 0 && done >= playable ? "selesai" : "main", done, of: Math.max(playable, done),
        };
      }));
      return {
        id,
        title: gtsGameName(str(row.title), game.person),
        status: (str(row.status) || "belum") as GameStatus,
        open: sessionOpen(row, now),
        // A closing time already past while still open means "until it is closed by hand".
        closesAt: sessionOpen(row, now) && Date.parse(str(row.closes_at)) > now.getTime() ? strOrNull(row.closes_at) : null,
        autoOpenAt: str(row.status) === "belum" ? strOrNull(row.auto_open_at) : null,
        levels: slots.map(slot => {
          const spot = slot.spotId ? spots.get(slot.spotId) : undefined;
          return { level: slot.level, label: levelLabel(slot.level), grid: slot.grid, spot: spot?.name || null, hasPhoto: usable(spot), person: spot?.person === true };
        }),
        questions: inPlay.map(item => ({ ...item, name: spots.get(item.id)?.name ?? "", hasPhoto: usable(spots.get(item.id)) })),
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
        people: players.sort(bySeat),
      };
    }),
  };
}

/** Buka until the train arrives, +15 menit, Tutup dan simpan; the answer is the whole view again. */
export async function controlGts(input: GtsControlInput, now = new Date()): Promise<{ view: GtsControlView; message: string }> {
  const { data, error, fresh } = await readNewColumns(columns => db().from("mw_gts_sessions").select(columns).eq("id", input.id).maybeSingle(), "id,title,status,opens_at,closes_at", SESSION_NEW);
  if (error) mwFail(error);
  const row = data as Row | null;
  if (!row) throw new ServiceError(404, "Game tidak ditemukan. Muat ulang halaman.");
  const at = (minutes: number, from = now) => new Date(from.getTime() + minutes * 60_000).toISOString();

  let values: Row;
  let closing: Closing | null = null;
  let message: (game: string) => string;
  if (input.action === "buka") {
    await refuseControlWhileLocked("guess-the-spot");
    ({ values, closing } = await openingNow(now, fresh));
    const until = openFor(closing);
    message = game => `${game} dibuka ${until}`;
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
  if (closing && !sessionOpen(row, now)) await noteGtsOpened(input.id, title, closing, now);
  return { view, message: message(title) };
}
