import { z } from "zod";
import { practiceInputSchema, practiceText, type Practice } from "./latihan";
import { LAYAR_GAMES, LAYAR_TITLES } from "./layar";
import { clock, dayClock } from "./panitia/format";

/*
 * Kunci game (30 Des 2026, permintaan pemilik): one lock for every game of WAM 2026. Until its time a game shows only
 * its guide, and the server refuses to play it. The panitia's choice per game sits in mw_settings.module_config.kunci;
 * without one the game follows its session in the rundown. Pure; the server's part is src/lib/server/main-wam/kunci.ts.
 */

export const LOCK_GAMES = [...LAYAR_GAMES, "misi", "kuis"] as const;
export type LockGame = (typeof LOCK_GAMES)[number];
export const LOCK_TITLES: Record<LockGame, string> = { ...LAYAR_TITLES, misi: "Misi", kuis: "Kuis live" };

/** "jadwal" is the start and is never saved. */
export const LOCK_CHOICES = ["kunci", "jadwal", "buka"] as const;
export type LockChoice = (typeof LOCK_CHOICES)[number];
/** The panitia's last press for a game, and when. */
export type LockPress = { state: Exclude<LockChoice, "jadwal">; at: string };
export type LockConfig = Partial<Record<LockGame, LockPress>>;

export type LockHours = { startsAt: string; endsAt: string };
export type GameLock = {
  game: LockGame;
  /** The press that counts now; "jadwal" when the session decides. */
  choice: LockChoice;
  open: boolean;
  /** Why it is closed: before its session, after it, shut by the panitia, or no session to follow. Null while open. */
  reason: "belum" | "selesai" | "panitia" | "tanpa-jadwal" | null;
  /** Participants get the guide and nothing of the game. A photo game that has begun keeps its board, read only. */
  guide: boolean;
  hours: LockHours | null;
  /** Open only for whoever tries it, in mode uji or a practice: participants would find it closed now. */
  trial: boolean;
  /** The practice going on, for the penguji in it and the panitia's panel; never told to a participant. */
  practice?: Practice;
};

/** The photo games also shut when their session ends. The others run late with the evening and end by the panitia's own button. */
const ENDS_WITH_SESSION: readonly LockGame[] = ["night-bingo", "wahana"];
/** Every mission has hours of its own, so the schedule never shuts Misi as a whole. */
const OWN_HOURS: readonly LockGame[] = ["misi"];
/** How long a Buka before the session lasts: enough for that day, never until the event days later. */
const EARLY_OPEN_MS = 12 * 3_600_000;

/**
 * The press that still counts next to the hours. Kunci holds until somebody opens. Buka before the session opens early
 * and hands over to the hours at its start; pressed after the end it keeps the game open until Kunci.
 */
export function pressInForce(press: LockPress | null | undefined, hours: LockHours | null, now: number): LockPress | null {
  if (!press || press.state === "kunci" || !hours) return press ?? null;
  const at = Date.parse(press.at);
  return at >= Date.parse(hours.endsAt) || (now < Date.parse(hours.startsAt) && now - at < EARLY_OPEN_MS) ? press : null;
}

export function gameLock(game: LockGame, input: { press?: LockPress | null; hours: LockHours | null; now: number; trial: boolean; practice?: Practice }): GameLock {
  const { hours, now, trial, practice } = input;
  const choice = pressInForce(input.press, hours, now)?.state ?? "jadwal";
  const started = !!hours && now >= Date.parse(hours.startsAt), ends = ENDS_WITH_SESSION.includes(game);
  const closed = choice === "kunci" ? "panitia"
    : choice === "buka" || OWN_HOURS.includes(game) ? null
    : !hours ? "tanpa-jadwal"
    : !started ? "belum"
    : ends && now >= Date.parse(hours.endsAt) ? "selesai"
    : null;
  // Kunci holds in mode uji, but a practice is asked for by name and leaves the participants locked out.
  const tried = closed !== null && (!!practice || (trial && closed !== "panitia"));
  const open = !closed || tried;
  return { game, choice, open, reason: tried ? null : closed, guide: !open && !(ends && started), hours, trial: tried, ...(practice ? { practice } : {}) };
}

/** When a game that waits for its session opens by itself; null when only the panitia can open it. */
export const opensAtOf = (lock: Pick<GameLock, "reason" | "hours">): string | null => (lock.reason === "belum" ? lock.hours?.startsAt ?? null : null);

/** What the server answers when a closed game is played. */
export const LOCKED_TEXT: Record<NonNullable<GameLock["reason"]>, string> = {
  belum: "Belum waktunya. Game ini terbuka saat sesinya dimulai.",
  selesai: "Waktu game ini sudah habis.",
  panitia: "Game ini sedang dikunci panitia.",
  "tanpa-jadwal": "Game ini belum dibuka panitia.",
};
/** The panitia starts something inside a game participants cannot open yet. */
export const lockedControlText = (game: LockGame): string => `${LOCK_TITLES[game]} masih terkunci untuk peserta. Buka kuncinya dulu di Kunci game.`;

export function parseLocks(value: unknown): { kunci?: LockConfig } {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const kunci: LockConfig = {};
  for (const game of LOCK_GAMES) {
    const { state, at } = (raw[game] ?? {}) as { state?: unknown; at?: unknown };
    if ((state === "buka" || state === "kunci") && typeof at === "string" && Number.isFinite(Date.parse(at))) kunci[game] = { state, at };
  }
  return Object.keys(kunci).length ? { kunci } : {};
}

export function withLock(config: LockConfig | undefined, game: LockGame, choice: LockChoice, now: Date): LockConfig {
  const next = { ...config };
  if (choice === "jadwal") delete next[game]; else next[game] = { state: choice, at: now.toISOString() };
  return next;
}

/** When the app opens for everyone: a game opened by hand for a trial goes back to its schedule, a game shut by hand stays shut. */
export const locksForEveryone = (config: LockConfig | undefined): LockConfig =>
  Object.fromEntries(Object.entries(config ?? {}).filter(([, press]) => press.state === "kunci"));

/** Made-up locks for the previews: every state once. */
export function sampleLocks(now = Date.parse("2027-01-06T17:30:00+07:00")): GameLock[] {
  const at = (day: string, from: string, to: string): LockHours => ({ startsAt: `2027-01-${day}T${from}:00+07:00`, endsAt: `2027-01-${day}T${to}:00+07:00` });
  const hours: Partial<Record<LockGame, LockHours>> = { "guess-the-spot": at("05", "10:35", "17:02"), karaoke: at("05", "20:00", "22:00"), "night-bingo": at("06", "16:40", "19:40"), wahana: at("07", "09:00", "13:00") };
  return LOCK_GAMES.map(game => gameLock(game, { hours: hours[game] ?? null, now, trial: false, press: game === "karaoke" ? { state: "kunci", at: "2027-01-05T22:10:00+07:00" } : null }));
}

/* ── The panel in Panitia and Admin ───────────────────────────────────────────────────────────── */

export const LOCK_CHOICE_LABELS: Record<LockChoice, string> = { kunci: "Kunci", jadwal: "Ikut jadwal", buka: "Buka" };

export const LOCK_DONE: Record<LockChoice, string> = { kunci: "dikunci", jadwal: "ikut jadwal", buka: "dibuka" };

/** One or two sentences under a game: what participants find now, and what happens by itself. */
export function lockText({ game, choice, open, reason, hours, trial, practice }: GameLock, now: Date = new Date()): string {
  if (practice) return practiceText(practice, now);
  if (choice === "kunci") return "Dikunci panitia sampai dibuka lagi. Peserta hanya bisa membaca cara mainnya.";
  if (trial) return `Penguji bisa mencoba. Untuk peserta, ${hours ? (now.getTime() < Date.parse(hours.startsAt) ? `terbuka sendiri ${dayClock(hours.startsAt, now)}` : "waktunya sudah habis") : "terkunci sampai panitia membukanya"}.`;
  if (reason === "belum") return `Terbuka sendiri ${dayClock(hours!.startsAt, now)}.`;
  if (reason === "tanpa-jadwal") return "Tidak punya jam di Agenda, jadi hanya terbuka kalau panitia membukanya.";
  if (reason === "selesai") return `Tutup sendiri ${dayClock(hours!.endsAt, now)}. Peserta masih bisa melihat hasilnya.`;
  if (OWN_HOURS.includes(game) && choice === "jadwal") return "Tiap misi terbuka dan tertutup menurut jamnya sendiri.";
  if (choice === "buka") return hours && now.getTime() < Date.parse(hours.startsAt) ? `Dibuka lebih awal, lalu ikut jadwal mulai ${dayClock(hours.startsAt, now)}.` : "Dibuka panitia sampai dikunci lagi.";
  return open && ENDS_WITH_SESSION.includes(game) ? `Tutup sendiri jam ${clock(hours!.endsAt)}.` : "Terbuka sejak sesinya mulai, sampai dikunci panitia.";
}

/** `practice`: one goes on in this game, and Buka ends it. */
export function lockAsk(game: LockGame, choice: LockChoice, practice = false): { title: string; body: string; confirmLabel: string } {
  const name = LOCK_TITLES[game];
  if (choice === "buka") return { title: `Buka ${name}?`, body: `Semua peserta bisa masuk sekarang, walau belum waktunya.${practice ? " Latihannya selesai dan hasil latihan dihapus." : ""}`, confirmLabel: "Buka" };
  if (choice === "kunci") return { title: `Kunci ${name}?`, body: "Peserta tidak bisa main sampai dibuka lagi. Hasil yang sudah masuk tetap tersimpan.", confirmLabel: "Kunci" };
  return { title: `${name} ikut jadwal?`, body: game === "misi" ? "Tiap misi kembali terbuka dan tertutup menurut jamnya sendiri." : "Game terbuka saat sesinya di Agenda dimulai. Tanpa sesi, game tetap terkunci.", confirmLabel: "Ikut jadwal" };
}

export const lockInputSchema = z.union([z.object({ game: z.enum(LOCK_GAMES), choice: z.enum(LOCK_CHOICES) }).strict(), practiceInputSchema]);
export type LockInput = z.infer<typeof lockInputSchema>;
