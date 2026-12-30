import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LOCK_GAMES, type LockConfig, type LockGame } from "@/lib/main-wam/kunci";
import type { PracticeGame, Practices } from "@/lib/main-wam/latihan";
import type { MainWamSettings } from "@/lib/main-wam/types";

/* Kunci game on the server: who asks for a closed game is refused before anything of it is read, and no participant API of a game forgets to ask. */

const state = vi.hoisted(() => ({ config: {} as Record<string, unknown>, mode: "semua", hours: null as { startsAt: string; endsAt: string } | null, saved: [] as unknown[], gate: [] as string[], tester: false, latihan: {} as Practices, ended: [] as unknown[], started: [] as unknown[], told: [] as string[], fails: false }));
vi.mock("server-only", () => ({}));
vi.mock("./bingo-jam", () => ({ gameHours: async () => state.hours, bingoHours: async () => state.hours }));
vi.mock("./gate", () => {
  const context = (name: string) => async () => { state.gate.push(name); return { viewer: { id: "p1", tester: state.tester }, settings: { mode: state.mode, moduleConfig: state.config, latihan: state.latihan } }; };
  return { requireMainWamApi: context("masuk"), requireActionApi: (key: string) => context(`aksi ${key}`)(), requireModuleApi: (key: string) => context(`modul ${key}`)() };
});
vi.mock("./settings", () => ({
  readMainWamSettings: async () => ({ mode: state.mode, moduleConfig: state.config, latihan: state.latihan }),
  mainWamSettingsState: async () => ({ mode: state.mode, moduleConfig: state.config, latihan: state.latihan }),
  settingsChanged: () => undefined,
  writeSettingsColumns: async (values: { module_config: Record<string, unknown> }) => { state.saved.push(values); state.config = values.module_config; return { mode: state.mode, moduleConfig: state.config, latihan: state.latihan }; },
}));
vi.mock("./game-notes", () => ({ notePracticeStarted: async (game: string) => { state.told.push(game); } }));
vi.mock("./latihan", () => ({
  readPractices: async () => state.latihan,
  startPractice: async (game: PracticeGame, by: string | null, until: number) => { state.started.push([game, by, until]); state.latihan = { ...state.latihan, [game]: { at: new Date().toISOString(), until: new Date(until).toISOString() } }; },
  endPractice: async (game: PracticeGame, by: string | null = null, cut?: number) => {
    if (state.fails) throw new Error("putus");
    state.ended.push([game, by, cut]);
    state.latihan = Object.fromEntries(Object.entries(state.latihan).filter(([key]) => key !== game));
  },
}));
const server = await import("./kunci");

const HOUR = 3_600_000;
const session = (from: number, to: number) => ({ startsAt: new Date(Date.now() + from * HOUR).toISOString(), endsAt: new Date(Date.now() + to * HOUR).toISOString() });
const press = (choice: "buka" | "kunci"): LockConfig => Object.fromEntries(LOCK_GAMES.map(game => [game, { state: choice, at: new Date().toISOString() }]));
const refused = async (game: LockGame) => server.requireGameApi(game).then(() => null, error => error.status as number);
const all = async () => Object.fromEntries(await Promise.all(LOCK_GAMES.map(async game => [game, await refused(game)])));

beforeEach(() => { state.config = {}; state.mode = "semua"; state.hours = session(2, 5); state.saved = []; state.gate = []; state.tester = false; state.latihan = {}; state.ended = []; state.started = []; state.told = []; state.fails = false; });

describe("a participant's request", () => {
  it("is refused with 423 before the time, for every game; missions keep their own hours", async () => {
    expect(await all()).toEqual({ ...Object.fromEntries(LOCK_GAMES.map(game => [game, 423])), misi: null });
    // Who may at all is asked first, by each game's own gate.
    expect(new Set(state.gate)).toEqual(new Set(["masuk", "aksi misi", "modul kuis"]));
  });

  it("goes through once the session runs, or the panitia pressed Buka, and in mode uji", async () => {
    state.hours = session(-1, 2);
    expect(await all()).toEqual({ ...Object.fromEntries(LOCK_GAMES.map(game => [game, null])), kuis: 423 });
    state.hours = session(2, 5);
    state.config = { kunci: press("buka") };
    expect(new Set(Object.values(await all()))).toEqual(new Set([null]));
    state.config = {}; state.mode = "uji";
    expect(new Set(Object.values(await all()))).toEqual(new Set([null]));
  });

  it("is refused by Kunci for every game, for testers too", async () => {
    state.config = { kunci: press("kunci") };
    for (state.mode of ["semua", "uji"]) expect(new Set(Object.values(await all()))).toEqual(new Set([423]));
  });
});

describe("the panitia", () => {
  it("changes one game's lock and leaves the rest of the settings alone", async () => {
    state.config = { layar: { live: ["vote"] }, kunci: { misi: { state: "kunci", at: "2027-01-05T10:00:00.000Z" } } };
    const locks = await server.setLock("vote", "buka");
    expect(locks.find(lock => lock.game === "vote")).toMatchObject({ choice: "buka", open: true });
    expect(state.saved).toEqual([{ module_config: { layar: { live: ["vote"] }, kunci: { misi: { state: "kunci", at: "2027-01-05T10:00:00.000Z" }, vote: { state: "buka", at: expect.any(String) } } } }]);
  });

  it("cannot start what participants cannot open, and reads why", async () => {
    state.hours = session(-1, 2);
    await expect(server.refuseControlWhileLocked("vote")).resolves.toBeUndefined();
    state.hours = null;
    await expect(server.refuseControlWhileLocked("vote")).rejects.toMatchObject({ status: 409, message: "Vote masih terkunci untuk peserta. Buka kuncinya dulu di Kunci game." });
  });

  it("tells open screens which games show only their guide", async () => {
    expect(await server.lockedGames({ mode: "semua", moduleConfig: {} } as MainWamSettings)).toEqual(LOCK_GAMES.filter(game => game !== "misi"));
  });
});

describe("latihan", () => {
  const running = (game: PracticeGame, hours = 1) => { state.latihan = { [game]: { at: new Date(Date.now() - HOUR).toISOString(), until: new Date(Date.now() + hours * HOUR).toISOString() } }; };

  it("lets the penguji into that one game, also a game under Kunci, and nobody else", async () => {
    running("karaoke");
    state.config = { kunci: press("kunci") };
    expect([await refused("karaoke"), state.ended]).toEqual([423, []]);
    state.tester = true;
    expect([await refused("karaoke"), await refused("vote")]).toEqual([null, 423]);
    // The panitia run it, but it opens nothing for participants.
    await expect(server.refuseControlWhileLocked("karaoke")).resolves.toBeUndefined();
    expect(await server.gameIsOpen("karaoke")).toBe(false);
  });

  it("is wiped by whoever comes first once it is over, and takes no more answers", async () => {
    running("vote", -0.1);
    state.tester = true;
    expect([await refused("vote"), state.ended]).toEqual([423, [["vote", null, undefined]]]);
  });

  it("never wipes what participants did: once their session runs, only what is older goes", async () => {
    running("wahana");
    state.hours = session(-0.5, 2);
    expect(await refused("wahana")).toBeNull();
    expect(state.ended).toEqual([["wahana", null, Date.parse(state.hours!.startsAt)]]);
    // A wipe that fails does not keep participants out; the next request tries again with the same moment.
    running("wahana"); state.fails = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await refused("wahana")).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("Buka wipes it before anyone gets in, and does not open when that fails", async () => {
    running("vote"); state.fails = true;
    await expect(server.setLock("vote", "buka")).rejects.toThrow("putus");
    expect(state.saved).toEqual([]);
    state.fails = false;
    const locks = await server.setLock("vote", "buka");
    expect([state.ended, locks.find(lock => lock.game === "vote")?.open]).toEqual([[["vote", null, undefined]], true]);
  });

  it("starts on a closed game only, tells the penguji, and shows beside the lock participants have", async () => {
    const locks = await server.setPractice("karaoke", true, "p9");
    expect([state.started, state.told]).toEqual([[["karaoke", "p9", Date.parse(state.hours!.startsAt) - HOUR / 2]], ["karaoke"]]);
    expect(locks.find(lock => lock.game === "karaoke")).toMatchObject({ open: false, guide: true, practice: { until: expect.any(String) } });
    await server.setPractice("karaoke", false, "p9");
    expect(state.ended).toEqual([["karaoke", "p9", undefined]]);
  });

  it("is refused in mode uji, on an open game and just before a session", async () => {
    const why = (game: PracticeGame) => server.setPractice(game, true, null).then(() => null, error => [error.status, error.message]);
    state.hours = session(0.5, 3);
    expect(await why("karaoke")).toEqual([409, "Sesi game ini sudah terlalu dekat untuk latihan."]);
    state.hours = session(-1, 3);
    expect(await why("karaoke")).toEqual([409, "Game ini sedang terbuka untuk peserta, jadi tidak bisa dipakai latihan."]);
    state.mode = "uji";
    expect(await why("karaoke")).toEqual([409, "Dalam mode uji, penguji sudah bisa mencoba semua game."]);
    expect(state.started).toEqual([]);
  });
});

describe("no way around it", () => {
  const list = (folder: string, name: string) => execFileSync("find", [folder, "-name", name], { encoding: "utf8" }).trim().split("\n").sort();

  it("every participant API of a game asks through requireGameApi", () => {
    // The host's own control, and what holds nothing of a mission: the ranking, taking a proof or a tag back, and the check of Momen photos (detectPhotos asks the lock itself).
    const others = ["kuis/[id]/kendali", "misi/peringkat", "misi/[id]/otomatis", "misi/tag/[photoId]", "misi/deteksi"];
    const root = "src/app/api/wam/acara/";
    const open = ["gts", "karaoke", "vote", "wahana", "bingo", "foto-bebas", "kuis", "misi"].flatMap(game => list(root + game, "route.ts"))
      .filter(file => !readFileSync(file, "utf8").includes("await requireGameApi(")).map(file => file.slice(root.length, -"/route.ts".length));
    expect(open.sort()).toEqual([...others].sort());
  });

  it("every game page asks the lock before it reads anything of the game", () => {
    const root = "src/app/wam/acara/(app)/";
    const pages = [...list(`${root}game`, "page.tsx"), `${root}kuis/[id]/page.tsx`, `${root}misi/page.tsx`, `${root}misi/[id]/kerjakan/page.tsx`]
      // Lihat live asks through mayWatchLive. A recap opens also when its game is locked again after the end: recapView holds it until the panitia told it (rekap.test.ts).
      .filter(file => !/\/kendali|\/panitia|\/kelola|\/live\/|\/rekap\//.test(file));
    expect(pages.length).toBeGreaterThanOrEqual(8);
    for (const file of pages) expect(readFileSync(file, "utf8"), file).toMatch(/await lockOf\(/);
  });
});
