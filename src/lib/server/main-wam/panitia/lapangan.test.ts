import { beforeEach, describe, expect, it, vi } from "vitest";
import { sampleGtsControlView } from "@/lib/main-wam/gts";
import { sampleKaraokeView } from "@/lib/main-wam/karaoke";
import { defaultSettings } from "@/lib/main-wam/settings";
import type { MainWamViewer } from "@/lib/main-wam/types";
import type { MainWamContext } from "../gate";

/*
 * The board as the server hands it: who opened a game only for Monitoring, a part that fails is named and the rest
 * stays, one read shared for a few seconds, and an opener's name that is older than the opening is not shown.
 * The games' own readers are mocked; the opener's table is a small fake. Invented names.
 */

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, error: null as { code: string; message: string } | null, reads: 0, voteFails: false, recaps: [] as string[], saved: [] as Row[] }));
vi.mock("./common", () => ({ db: () => ({ from: (table: string) => ({
  select: (_columns: string, options?: { head?: boolean }) => ({
    in: async (column: string, ids: string[]) => (table === "mw_game_openings" && state.error ? { data: null, error: state.error }
      : options?.head ? { count: 2, error: null } : { data: (state.tables[table] ?? []).filter(row => ids.includes(String(row[column]))), error: null }),
  }),
  upsert: async (row: Row) => { if (!state.error) state.saved.push(row); return { error: state.error }; },
}) }) }));
vi.mock("../ai-lab", () => ({ labBoard: async () => ({ hours: { open: "2027-01-06T02:30:00.000Z", close: "2027-01-06T07:00:00.000Z" }, phase: "buka", storage: true, groups: [] }) }));
vi.mock("../spill", () => ({ spillNow: async () => undefined }));
vi.mock("../rekap", () => ({ recapsWaiting: async () => state.recaps }));
vi.mock("../people", () => ({ mainWamPeople: async () => new Map([["p-dimas", { name: "Dimas" }]]) }));
vi.mock("../read", () => ({ shownSessions: async () => { state.reads += 1; return { data: [], migrated: true }; } }));
vi.mock("../bingo-jam", () => ({ wahanaHours: async () => null, bingoHours: async () => ({ startsAt: "2027-01-06T19:00:00+07:00", endsAt: "2027-01-06T21:00:00+07:00", gate: null }) }));
vi.mock("./moderation", () => ({ waitingCounts: async () => ({ photos: 1, comments: 2 }) }));
vi.mock("../foto-bebas", () => ({ freeWaiting: async () => ({ bns: 0, jtp1: 2 }) }));
vi.mock("../layar", () => ({ layarView: async () => ({ startsAt: "2027-01-06T19:00:00+07:00", endsAt: "2027-01-06T21:00:00+07:00", waiting: 0, done: 0, total: 0, riding: [] }) }));
vi.mock("../vote", () => ({ voteBoard: async () => { if (state.voteFails) throw new Error("vote"); return { sessions: [], totalVoters: 0, totalBod: 0, demo: false }; } }));
vi.mock("../karaoke", () => ({ karaokeControlView: async () => ({ ...sampleKaraokeView(), demo: false, turns: [] }) }));
const OPENED = "2027-01-06T03:00:00.000Z";
vi.mock("../gts", () => ({ loadGtsControl: async () => {
  const view = sampleGtsControlView();
  return { ...view, sample: false, sessions: [{ ...view.sessions[0], id: "g1", open: true, status: "dibuka", closesAt: null }] };
} }));

const { clearFieldCache, fieldBoard } = await import("./lapangan");
const { recordOpening } = await import("./pembuka");
const NOW = new Date("2027-01-06T03:05:00Z");
const context = (roles: MainWamViewer["roles"], position = "Intern Event") => ({ viewer: { id: "x", roles, position } as unknown as MainWamViewer, settings: { ...defaultSettings(), modules: { ...defaultSettings().modules, misi: true } } }) as unknown as MainWamContext;
const game = async (who: MainWamContext) => (await fieldBoard(who, NOW)).items.find(item => item.key === "guess-the-spot:g1")!;

beforeEach(() => {
  clearFieldCache();
  Object.assign(state, { error: null, reads: 0, voteFails: false, recaps: [], saved: [], tables: {
    mw_game_openings: [{ game: "guess-the-spot", subject_id: "g1", opened_by: "p-dimas", opened_at: OPENED }], mw_gts_sessions: [{ id: "g1", opens_at: OPENED }],
  } });
});

describe("the board", () => {
  it("names who opened a game for Monitoring, never for Lapangan", async () => {
    expect((await game(context(["panitia"]))).opener).toEqual({ name: "Dimas", at: OPENED });
    expect(await game(context([]))).not.toHaveProperty("opener");
  });

  it("does not show a name older than the opening (opened again in Admin), nor fail before the migration", async () => {
    state.tables.mw_gts_sessions = [{ id: "g1", opens_at: "2027-01-06T03:04:00.000Z" }];
    expect((await game(context(["panitia"]))).opener).toEqual({ name: null, at: null });
    clearFieldCache();
    state.error = { code: "42P01", message: "relation does not exist" };
    expect((await game(context(["panitia"]))).opener).toEqual({ name: null, at: null });
  });

  it("adds up the reports of Momen, the mission photos and the rides outside the list", async () => {
    expect((await fieldBoard(context([]), NOW)).reviews.map(item => [item.key, item.count])).toEqual([["momen", 3], ["misi", 2], ["wahana", 2]]);
  });

  it("names a part that cannot be read and keeps the rest", async () => {
    state.voteFails = true;
    const board = await fieldBoard(context([]), NOW);
    expect(board.missing).toEqual(["Vote"]);
    expect(board.items.map(item => item.game)).toEqual(["guess-the-spot", "karaoke", "ai-lab", "night-bingo", "wahana"]);
  });

  it("keeps saying which recap waits to be announced", async () => {
    state.recaps = ["night-bingo"];
    expect((await fieldBoard(context([]), NOW)).recaps).toEqual([{ game: "night-bingo", title: "BNS Bingo Thriller", href: "/wam2026/kelola/game/bingo/hasil" }]);
  });

  it("shares one read for a few seconds, and reads again right after a button", async () => {
    await Promise.all([fieldBoard(context([]), NOW), fieldBoard(context(["panitia"]), NOW)]);
    expect(state.reads).toBe(1);
    await fieldBoard(context([]), NOW, true);
    expect(state.reads).toBe(2);
    await fieldBoard(context([]), new Date(NOW.getTime() + 6_000));
    expect(state.reads).toBe(3);
  });
});

describe("saving who opened it", () => {
  it("writes the game, the person and the moment, and never throws", async () => {
    await recordOpening("vote", "v1", "p-dimas", NOW);
    expect(state.saved).toEqual([{ game: "vote", subject_id: "v1", opened_by: "p-dimas", opened_at: NOW.toISOString() }]);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    state.error = { code: "42P01", message: "relation does not exist" };
    await expect(recordOpening("vote", "v1", "p-dimas", NOW)).resolves.toBeUndefined();
    warn.mockRestore();
  });
});
