import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gameLock, LOCK_GAMES, lockInputSchema, locksForEveryone, lockText, opensAtOf, parseLocks, pressInForce, withLock, type LockGame, type LockPress } from "./kunci";
import { GAME_GUIDES } from "./kunci-panduan";

const at = (time: string, day = "06") => `2027-01-${day}T${time}:00+07:00`;
const ms = (time: string, day?: string) => Date.parse(at(time, day));
const hours = { startsAt: at("16:40"), endsAt: at("19:40") };
const press = (state: LockPress["state"], time: string, day?: string): LockPress => ({ state, at: at(time, day) });
const lock = (game: LockGame, now: string, extra: { press?: LockPress; hours?: typeof hours | null; trial?: boolean } = {}) =>
  gameLock(game, { hours, trial: false, ...extra, now: ms(now) });
const brief = ({ open, reason, guide }: ReturnType<typeof gameLock>) => [open, reason, guide];

describe("one lock for every game", () => {
  it("follows the session: shut before it, and only the photo games shut again after it, with their results still readable", () => {
    expect(["16:39", "16:40", "19:40"].map(now => brief(lock("night-bingo", now)))).toEqual([[false, "belum", true], [true, null, false], [false, "selesai", false]]);
    expect(["16:39", "16:40", "19:40"].map(now => brief(lock("karaoke", now)))).toEqual([[false, "belum", true], [true, null, false], [true, null, false]]);
  });

  it("stays shut without a session until the panitia opens it; Misi has hours per mission", () => {
    for (const game of ["vote", "kuis"] as const) {
      expect(brief(lock(game, "12:00", { hours: null }))).toEqual([false, "tanpa-jadwal", true]);
      expect(brief(lock(game, "12:00", { hours: null, press: press("buka", "09:00", "02") }))).toEqual([true, null, false]);
    }
    expect(brief(lock("misi", "12:00", { hours: null }))).toEqual([true, null, false]);
    expect(brief(lock("misi", "12:00", { hours: null, press: press("kunci", "11:00") }))).toEqual([false, "panitia", true]);
  });

  it("holds Kunci until somebody opens, also over the start of the session and in mode uji", () => {
    for (const game of LOCK_GAMES) for (const trial of [false, true]) expect(lock(game, "17:00", { press: press("kunci", "10:00", "02"), trial })).toMatchObject({ open: false, reason: "panitia", choice: "kunci" });
    // A photo game that has begun keeps its board, read only.
    expect(lock("wahana", "17:00", { press: press("kunci", "16:50") }).guide).toBe(false);
    expect(lock("wahana", "16:00", { press: press("kunci", "15:50") }).guide).toBe(true);
  });

  it("lets Buka before the session last that day only, and hands over to the hours at the start", () => {
    expect(lock("night-bingo", "15:00", { press: press("buka", "14:00") })).toMatchObject({ open: true, choice: "buka" });
    expect(lock("night-bingo", "15:00", { press: press("buka", "14:00", "05") })).toMatchObject({ open: false, choice: "jadwal" });
    expect(pressInForce(press("buka", "14:00"), hours, ms("17:00"))).toBeNull();
    expect(lock("night-bingo", "19:40", { press: press("buka", "14:00") }).open).toBe(false);
    expect(lock("night-bingo", "23:00", { press: press("buka", "19:45") })).toMatchObject({ open: true, choice: "buka" });
  });

  it("lets testers in before the time in mode uji, and says participants would not get in", () => {
    const tried = lock("karaoke", "10:00", { trial: true });
    expect(tried).toMatchObject({ open: true, guide: false, trial: true });
    expect(lockText(tried, new Date(at("10:00")))).toMatch(/^Penguji bisa mencoba\. Untuk peserta, terbuka sendiri /);
  });

  it("says when it opens by itself, and only then", () => {
    expect(opensAtOf(lock("karaoke", "10:00"))).toBe(hours.startsAt);
    expect(opensAtOf(lock("karaoke", "10:00", { press: press("kunci", "09:00") }))).toBeNull();
    expect(opensAtOf(lock("vote", "10:00", { hours: null }))).toBeNull();
  });
});

describe("the saved choice", () => {
  it("keeps what is valid and drops the rest", () => {
    const vote = { state: "buka", at: at("10:00") };
    expect(parseLocks({ vote, kuis: { state: "jadwal", at: at("10:00") }, misi: { state: "kunci" }, catur: vote, wahana: "buka" })).toEqual({ kunci: { vote } });
    for (const bad of [null, [], "x", {}]) expect(parseLocks(bad)).toEqual({});
  });

  it("changes one game, and Ikut jadwal removes the press", () => {
    const now = new Date(at("10:00")), one = withLock({ misi: press("kunci", "09:00") }, "vote", "buka", now);
    expect(one).toEqual({ misi: press("kunci", "09:00"), vote: { state: "buka", at: now.toISOString() } });
    expect(withLock(one, "vote", "jadwal", now)).toEqual({ misi: press("kunci", "09:00") });
  });

  it("drops what was opened for a trial once the app opens for everyone, never what was locked", () => {
    expect(locksForEveryone({ vote: press("buka", "09:00"), misi: press("kunci", "09:00") })).toEqual({ misi: press("kunci", "09:00") });
  });

  it("takes only a known game and choice from the phone", () => {
    expect(lockInputSchema.safeParse({ game: "vote", choice: "buka" }).success).toBe(true);
    for (const bad of [{ game: "catur", choice: "buka" }, { game: "vote", choice: "hapus" }, { game: "vote", choice: "buka", at: "x" }]) expect(lockInputSchema.safeParse(bad).success).toBe(false);
  });
});

/** The size of a WebP (VP8 lossy), from its header. */
const sizeOf = (file: string) => { const bytes = readFileSync(file); return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff]; };

it("shows only pictures that exist, at their own size, and keeps no picture nobody shows", () => {
  const images = LOCK_GAMES.flatMap(game => GAME_GUIDES[game].steps.flatMap(step => (step.image ? [step.image] : [])));
  for (const image of images) {
    expect(existsSync(`public${image.src}`), image.src).toBe(true);
    expect(sizeOf(`public${image.src}`), image.src).toEqual([image.width, image.height]);
    expect(image.alt).toBeTruthy();
  }
  expect(readdirSync("public/wam/cara-main").sort()).toEqual(images.map(image => image.src.split("/").pop()).sort());
});
