import "server-only";
import { gameLock, LOCK_GAMES, LOCKED_TEXT, lockedControlText, withLock, type GameLock, type LockChoice, type LockGame, type LockHours } from "@/lib/main-wam/kunci";
import type { MainWamSettings } from "@/lib/main-wam/types";
import { ServiceError } from "../config";
import { bingoHours, gameHours } from "./bingo-jam";
import { requireActionApi, requireMainWamApi, requireModuleApi, type MainWamContext } from "./gate";
import { mainWamSettingsState, readMainWamSettings, writeSettingsColumns } from "./settings";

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

export async function lockOf(settings: MainWamSettings, game: LockGame, now = Date.now()): Promise<GameLock> {
  return gameLock(game, { press: settings.moduleConfig?.kunci?.[game], hours: await hoursOf(game), now, trial: settings.mode === "uji" });
}

export const allLocks = async (settings: MainWamSettings, now = Date.now()): Promise<GameLock[]> =>
  Promise.all(LOCK_GAMES.map(game => lockOf(settings, game, now)));

/** The games a participant finds locked now, for an open screen to swap (LockWatch). */
export const lockedGames = async (settings: MainWamSettings): Promise<LockGame[]> =>
  (await allLocks(settings)).filter(lock => lock.guide).map(lock => lock.game);

/**
 * Refuses while participants get only the guide. A photo game that has begun answers by its own rule instead (bingoClosed,
 * wahanaClosed, freeClosed): its results stay readable, and a photo that was on its way when it closed still arrives.
 */
export async function refuseLocked(settings: MainWamSettings, game: LockGame): Promise<void> {
  const lock = await lockOf(settings, game);
  if (lock.guide) throw new ServiceError(LOCKED_STATUS, LOCKED_TEXT[lock.reason ?? "panitia"]);
}

/** The gate of a game's participant API: who may, then whether the game is open. */
export async function requireGameApi(game: LockGame, options: { readOnly?: boolean } = {}): Promise<MainWamContext> {
  const context = game === "misi" ? await requireActionApi("misi") : game === "kuis" ? await requireModuleApi("kuis") : await requireMainWamApi(options);
  await refuseLocked(context.settings, game);
  return context;
}

export const gameIsOpen = async (game: LockGame): Promise<boolean> => (await lockOf(await readMainWamSettings(), game)).open;

/** The panitia opens a vote, a scoring or a game: refused while participants could not get in, since opening tells everyone. */
export async function refuseControlWhileLocked(game: LockGame): Promise<void> {
  if (!(await gameIsOpen(game))) throw new ServiceError(409, lockedControlText(game));
}

/** The panitia's choice for one game; nobody's answers, photos or points change. */
export async function setLock(game: LockGame, choice: LockChoice): Promise<GameLock[]> {
  const { moduleConfig } = await mainWamSettingsState();
  const kunci = withLock(moduleConfig.kunci, game, choice, new Date());
  return allLocks(await writeSettingsColumns({ module_config: { ...moduleConfig, kunci } }));
}
