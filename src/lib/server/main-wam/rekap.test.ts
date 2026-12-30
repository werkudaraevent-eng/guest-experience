import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Practices } from "@/lib/main-wam/latihan";
import type { MainWamContext } from "./gate";
import { callsOf, fake, newRequest } from "./fake-db.test-helper";

/* Umumkan rekap on the server, with BNS: what holds it back, that it is told once, who follows whom, and that nothing is shown before. Made-up kelompok. */

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => { state.after.push(task); } }));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./demo", () => ({ demoOn: async () => false }));
vi.mock("../r2", async original => ({ ...(await original<typeof import("../r2")>()), isR2Configured: () => true, presignDownload: async (key: string) => `https://foto.test/${key}` }));
const GROUPS = [1, 2].map(n => ({ id: `g${n}`, number: n, name: n === 1 ? "BINTANG" : "RIMBA", sort: n, members: [{ employeeId: `p${n}` }] }));
vi.mock("./read", () => ({ listGroupsReal: async () => ({ data: GROUPS, migrated: true }) }));
const points = (bingo: number) => async () => GROUPS.map(group => ({ ...group, scores: { gts: 0, bingo, wahana: 0 } }));
vi.mock("./klasemen", () => ({ groupStandings: points(450), practiceStandings: points(125) }));
vi.mock("./latihan", () => ({ readPractices: async () => state.latihan }));
vi.mock("./settings", () => ({ mainWamSettingsState: async () => ({ mode: state.mode, latihan: state.latihan }) }));
vi.mock("./bingo-jam", () => ({ bingoHours: async () => state.hours, wahanaHours: async () => null }));
vi.mock("./karaoke", () => ({ karaokeStage: async () => ({ turns: [], favorit: null }), karaokeToldAt: async () => null, karaokeResultPoints: async () => ({ error: null, points: new Map() }) }));
vi.mock("./nilai", () => ({ readOlympics: async () => ({ sports: state.sports }) }));
vi.mock("./notes", () => ({ trySendMainWamNote: async (note: Record<string, unknown>) => { state.notes.push(note); return 1; } }));
const state = vi.hoisted(() => ({ after: [] as (() => Promise<void>)[], notes: [] as Record<string, unknown>[], mode: "semua", latihan: {} as Practices, sports: [] as { id: string; name: string; winners: (string | null)[] }[], hours: { startsAt: "", endsAt: "", gate: null as null | { state: "buka" | "tutup"; at: string } } }));

const { announceRecap, recapBoard, recapForTv, recapsOnPhones, recapsWaiting, recapView, tellPhones, withdrawRecap } = await import("./rekap");

const HOUR = 3_600_000;
let settings: Map<string, unknown>, photos: Record<string, unknown>[];
const from = (offset: number) => new Date(Date.now() + offset).toISOString();
const photo = (id: string, group: string, cell: string, status: string) => ({ id, group_id: group, cell_id: cell, file_key: `${id}.jpg`, status, reviewed_at: from(-HOUR), created_at: from(-2 * HOUR) });

beforeEach(() => {
  newRequest(false);
  settings = new Map();
  Object.assign(state, { after: [], notes: [], mode: "semua", latihan: {}, sports: [], hours: { startsAt: from(-4 * HOUR), endsAt: from(-HOUR), gate: null } });
  photos = [photo("a", "g1", "c1", "sah"), photo("b", "g1", "c2", "sah"), photo("c", "g2", "c1", "sah")];
  fake.answer = q => {
    if (q.table === "pw_settings") {
      const [upsert] = callsOf(q, "upsert"), keys = callsOf(q, "in")[0]?.[1] as string[] | undefined;
      if (upsert) { const { key, value } = upsert[0] as { key: string; value: unknown }; if (!/^[a-z0-9_]{2,40}$/.test(key)) return { data: null, error: { code: "23514", message: "pw_settings_key_check" } }; settings.set(key, value); return { data: null }; }
      if (callsOf(q, "delete").length) { keys?.forEach(key => settings.delete(key)); return { data: null }; }
      return { data: [...settings].filter(([key]) => keys?.includes(key)).map(([key, value]) => ({ key, value })) };
    }
    if (q.table === "mw_bingo_cells") return { data: [{ id: "c1", title: "Aero Test", row_idx: 0, col_idx: 0 }, { id: "c2", title: "Matterhorn", row_idx: 0, col_idx: 1 }] };
    if (q.table === "mw_bingo_submissions") return { data: photos };
    return { data: [] };
  };
});
const member = { viewer: { id: "p1", tester: false, group: { number: 1 } }, settings: { mode: "semua" } } as unknown as MainWamContext;
/** The panitia pressed a minute ago, so the phones may follow. */
const told = (offset = -60_000) => { settings.set("mwr_night_bingo", { at: from(offset), by: "x", mode: "semua" }); newRequest(false); };

describe("the panitia's board", () => {
  it("has each kelompok's result with its photos, also while the game runs", async () => {
    state.hours.endsAt = from(HOUR);
    photos.push(photo("d", "g2", "c2", "ditinjau"));
    const board = await recapBoard("night-bingo");
    expect(board).toMatchObject({ phase: "jalan", told: null, sample: false });
    expect(board.blocked).toMatch(/Tutup gamenya/);
    expect(board.teams.map(team => [team.name, team.short, team.waiting])).toEqual([["BINTANG", "2 dari 2 misi", 0], ["RIMBA", "1 dari 2 misi", 1]]);
    expect(board.teams[0].finishedAt).not.toBeNull();
    expect(board.teams[1].tiles.map(tile => [tile.title, tile.state, tile.photo])).toEqual([["Aero Test", "sah", "https://foto.test/c.jpg"], ["Matterhorn", "dicek", "https://foto.test/d.jpg"]]);
  });

  it("cannot be announced while a photo waits", async () => {
    photos.push(photo("d", "g2", "c2", "ditinjau"));
    await expect(announceRecap("night-bingo", "x")).rejects.toMatchObject({ status: 409 });
    expect(settings.size).toBe(0);
    expect(state.after).toHaveLength(0);
  });

  it("can be tried in mode uji before the day, never in mode semua", async () => {
    state.hours = { startsAt: from(24 * HOUR), endsAt: from(27 * HOUR), gate: null };
    expect((await recapBoard("night-bingo")).phase).toBe("belum");
    state.mode = "uji";
    expect(await recapBoard("night-bingo")).toMatchObject({ phase: "selesai", rehearsal: true, blocked: null });
  });
});

describe("Umumkan rekap", () => {
  it("pressed in mode uji, never tells the real recap: Gelanggang Nusantara has no closing time to compare with", async () => {
    state.mode = "uji";
    state.sports = [{ id: "basket", name: "Basket", winners: ["g1", "g2", "g1"] }];
    expect((await announceRecap("olympics", "x")).told).not.toBeNull();
    state.mode = "semua";
    newRequest(false);
    expect(await recapBoard("olympics")).toMatchObject({ phase: "selesai", told: null, blocked: null });
    expect((await announceRecap("olympics", "x")).told).not.toBeNull();
  });

  it("is told once: a second press keeps the first and sends nothing again", async () => {
    const first = await announceRecap("night-bingo", "x");
    expect(first.told).not.toBeNull();
    expect((await announceRecap("night-bingo", "y")).told?.at).toBe(first.told?.at);
    expect(state.after).toHaveLength(1);
  });

  it("lets the phones follow the TV by 5 seconds", async () => {
    await announceRecap("night-bingo", "x");
    expect((await recapsOnPhones(member)).size).toBe(0);
    expect(await recapView(member, "night-bingo")).toBeNull();
    const tv = await recapForTv("night-bingo");
    expect(tv).toMatchObject({ headline: "3 misi, dua kelompok, satu malam", teams: [{ name: "BINTANG", photo: { url: "https://foto.test/a.jpg" } }, { name: "RIMBA" }] });
    expect(settings.has("mwr_night_bingo_tv")).toBe(true);
    newRequest(false);
    expect((await recapsOnPhones(member, Date.now() + 1_000)).size).toBe(0);
    expect([...(await recapsOnPhones(member, Date.now() + 5_100)).keys()]).toEqual(["night-bingo"]);
  });

  it("in a practice before the day, reaches the phones of the penguji only", async () => {
    state.hours = { startsAt: from(24 * HOUR), endsAt: from(27 * HOUR), gate: null };
    state.latihan = { "night-bingo": { at: from(-HOUR), until: from(HOUR) } };
    const board = await announceRecap("night-bingo", "x");
    expect(board).toMatchObject({ rehearsal: true, blocked: null, told: { onTv: false } });
    expect(board.teams[0].facts).toContainEqual(expect.objectContaining({ label: "Poin kelompok", value: expect.stringContaining("125") }));
    const tester = { viewer: { ...member.viewer, tester: true }, settings: { mode: "semua", latihan: state.latihan } } as MainWamContext;
    newRequest(false);
    const later = Date.now() + 60_000;
    expect([...(await recapsOnPhones(tester, later)).keys()]).toEqual(["night-bingo"]);
    expect((await recapsOnPhones(member, later)).size).toBe(0);
    expect(await recapView(member, "night-bingo", later)).toBeNull();
    // Its time is over and it was not wiped yet: no recap, for nobody.
    state.latihan = { "night-bingo": { at: from(-HOUR), until: from(-1_000) } };
    newRequest(false);
    expect((await recapsOnPhones(tester, later)).size).toBe(0);
  });

  it("rings the phones once they may show it, and not when it was taken back meanwhile", async () => {
    told();
    const { at } = settings.get("mwr_night_bingo") as { at: string };
    await tellPhones("night-bingo", at, async () => undefined);
    expect(state.notes).toMatchObject([{ link: "/wam2026/game/night-bingo/rekap", to: { audience: { type: "semua" } } }]);
    await withdrawRecap("night-bingo");
    await tellPhones("night-bingo", at, async () => undefined);
    expect(state.notes).toHaveLength(1);
  });

  it("gives a participant only their own kelompok, and hides it when the game opens again", async () => {
    told();
    const view = await recapView(member, "night-bingo");
    expect(view?.team?.name).toBe("BINTANG");
    expect(JSON.stringify(view)).not.toContain("RIMBA");
    state.hours.gate = { state: "buka", at: from(-1_000) };
    newRequest(false);
    expect(await recapView(member, "night-bingo")).toBeNull();
    expect(await recapForTv("night-bingo")).toBeNull();
  });
});

it("reminds whoever runs the event until it is announced, and forgets a closing of days ago", async () => {
  expect(await recapsWaiting()).toEqual(["night-bingo"]);
  told();
  expect(await recapsWaiting()).toEqual([]);
  settings.clear();
  expect(await recapsWaiting(Date.now() + 40 * HOUR)).toEqual([]);
});
