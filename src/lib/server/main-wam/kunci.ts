import "server-only";
import { gameLock, LOCK_DONE, LOCK_GAMES, LOCK_TITLES, LOCKED_TEXT, lockedControlText, withLock, type GameLock, type LockChoice, type LockGame, type LockHours, type LockInput } from "@/lib/main-wam/kunci";
import { isPracticeGame, PRACTICE_REFUSED, practiceUntil, practising, type PracticeGame } from "@/lib/main-wam/latihan";
import type { MainWamSettings, MainWamViewer } from "@/lib/main-wam/types";
import { ServiceError } from "../config";
import { bingoHours, gameHours } from "./bingo-jam";
import { requireActionApi, requireMainWamApi, requireModuleApi, type MainWamContext } from "./gate";
import { notePracticeStarted } from "./game-notes";
import { endPractice, readPractices, startPractice } from "./latihan";
import { mainWamSettingsState, readMainWamSettings, settingsChanged, writeSettingsColumns } from "./settings";

/*
 * Kunci game on the server (rules: src/lib/main-wam/kunci.ts). Every participant API of a game goes through
 * requireGameApi instead of its plain gate, and every game page asks lockOf before it reads anything of the game, so
 * a closed game never sends a question, a clue, a photo or what is judged (kunci-api.test.ts keeps a new route from
 * forgetting it).
 */

/** 423 Locked: the phone tells it apart from a refusal inside an open game. */
export const LOCKED_STATUS = 423;

/** Misi has hours per mission and Kuis live waits for its host, so neither has a session here. */
async function hoursOf(game: LockGame): Promise<LockHours | null> {
  if (game === "misi" || game === "kuis") return null;
  return game === "night-bingo" ? bingoHours() : gameHours(game);
}

/**
 * How the game stands for `viewer`, or without one for a participant. While its practice lasts a penguji finds it open and
 * nobody else learns of it. A practice that is over, by its time or because participants may get in, is wiped before
 * anyone gets an answer, so the first participant always finds the game as it was.
 */
export async function lockOf(settings: MainWamSettings, game: LockGame, viewer: Pick<MainWamViewer, "tester"> | null = null, now = Date.now()): Promise<GameLock> {
  const input = { press: settings.moduleConfig?.kunci?.[game], hours: await hoursOf(game), now, trial: settings.mode === "uji" };
  const lock = gameLock(game, input), practice = isPracticeGame(game) ? settings.latihan?.[game] : undefined;
  if (!practice) return lock;
  const forAll = lock.open && !lock.trial;
  if (forAll || !practising(settings, game, now)) {
    // Buka wiped it before it opened anything (setLock), so an open game here follows its session.
    const session = forAll && lock.hours ? Date.parse(lock.hours.startsAt) : NaN;
    await wipe(game as PracticeGame, Number.isFinite(session) && session <= now ? session : undefined);
    return lock;
  }
  return viewer?.tester ? gameLock(game, { ...input, practice }) : lock;
}

/** One wipe at a time per game. When it fails the game goes on: what participants make from the cut on is never wiped later either. */
const wiping = new Map<PracticeGame, Promise<void>>();
function wipe(game: PracticeGame, cut?: number): Promise<void> {
  const running = wiping.get(game) ?? endPractice(game, null, cut)
    .then(settingsChanged, error => console.warn("main-wam: latihan belum dihapus", game, error instanceof Error ? error.message : error))
    .finally(() => wiping.delete(game));
  wiping.set(game, running);
  return running;
}

/** Every lock as the panitia's panel shows it: how participants find the game, and its practice beside it. */
export const allLocks = async (settings: MainWamSettings, now = Date.now()): Promise<GameLock[]> =>
  Promise.all(LOCK_GAMES.map(async game => {
    const lock = await lockOf(settings, game, null, now);
    return practising(settings, game, now) && !(lock.open && !lock.trial) ? { ...lock, practice: settings.latihan![game as PracticeGame] } : lock;
  }));

/** The games this person finds locked now, for an open screen to swap (LockWatch). */
export const lockedGames = async (settings: MainWamSettings, viewer: Pick<MainWamViewer, "tester"> | null = null): Promise<LockGame[]> =>
  (await Promise.all(LOCK_GAMES.map(game => lockOf(settings, game, viewer)))).filter(lock => lock.guide).map(lock => lock.game);

/**
 * Refuses while participants get only the guide. A photo game that has begun answers by its own rule instead (bingoClosed,
 * wahanaClosed, freeClosed): its results stay readable, and a photo that was on its way when it closed still arrives.
 */
export async function refuseLocked(settings: MainWamSettings, game: LockGame, viewer: Pick<MainWamViewer, "tester"> | null = null): Promise<void> {
  let lock = await lockOf(settings, game, viewer);
  // The settings are a few seconds old: a practice that just ended must not take one more answer.
  if (lock.practice) lock = await lockOf({ ...settings, latihan: await readPractices() }, game, viewer);
  if (lock.guide) throw new ServiceError(LOCKED_STATUS, LOCKED_TEXT[lock.reason ?? "panitia"]);
}

/** The gate of a game's participant API: who may, then whether the game is open. */
export async function requireGameApi(game: LockGame, options: { readOnly?: boolean } = {}): Promise<MainWamContext> {
  const context = game === "misi" ? await requireActionApi("misi") : game === "kuis" ? await requireModuleApi("kuis") : await requireMainWamApi(options);
  await refuseLocked(context.settings, game, context.viewer);
  return context;
}

/** For participants: a practice does not count, so nothing opens by itself for everyone because of one. */
export const gameIsOpen = async (game: LockGame): Promise<boolean> => (await lockOf(await readMainWamSettings(), game)).open;

/** The panitia opens a vote, a scoring or a game: refused while participants could not get in, since opening tells everyone. In a practice it tells the penguji only (notes.ts). */
export async function refuseControlWhileLocked(game: LockGame): Promise<void> {
  if (!(await gameIsOpen(game)) && !practising({ mode: "semua", latihan: await readPractices() }, game)) throw new ServiceError(409, lockedControlText(game));
}

/** The panitia's choice for one game; nobody's answers, photos or points change. Buka ends its practice first, and does not open when that fails. */
export async function setLock(game: LockGame, choice: LockChoice): Promise<GameLock[]> {
  const { moduleConfig, latihan } = await mainWamSettingsState();
  if (choice === "buka" && isPracticeGame(game) && latihan?.[game]) await endPractice(game);
  const kunci = withLock(moduleConfig.kunci, game, choice, new Date());
  return allLocks(await writeSettingsColumns({ module_config: { ...moduleConfig, kunci } }));
}

/** The panitia starts or ends a practice of one game. */
export async function setPractice(game: PracticeGame, on: boolean, by: string | null, now = Date.now()): Promise<GameLock[]> {
  const settings = await mainWamSettingsState();
  if (on) {
    if (settings.mode === "uji") throw new ServiceError(409, PRACTICE_REFUSED.uji);
    // Wipes one that is over, so a new one can start.
    const lock = await lockOf(settings, game, null, now);
    if (lock.open) throw new ServiceError(409, PRACTICE_REFUSED.terbuka);
    const until = practiceUntil(lock.hours, now);
    if (until === null) throw new ServiceError(409, PRACTICE_REFUSED.dekat);
    if (!practising(settings, game, now)) {
      await startPractice(game, by, until);
      await notePracticeStarted(game);
    }
  } else await endPractice(game, by);
  settingsChanged();
  return allLocks({ ...settings, latihan: await readPractices() });
}

/** What Kunci game sends from Panitia and Admin: a lock, or a practice. */
export async function changeLock(input: LockInput, by: string | null): Promise<{ locks: GameLock[]; message: string }> {
  if ("choice" in input) return { locks: await setLock(input.game, input.choice), message: `${LOCK_TITLES[input.game]} ${LOCK_DONE[input.choice]}.` };
  const locks = await setPractice(input.game, input.latihan, by);
  return { locks, message: input.latihan ? `Latihan ${LOCK_TITLES[input.game]} dimulai.` : `Latihan ${LOCK_TITLES[input.game]} selesai. Hasilnya sudah dihapus.` };
}
