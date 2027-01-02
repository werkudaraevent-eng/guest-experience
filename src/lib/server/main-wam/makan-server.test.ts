import { beforeEach, describe, expect, it, vi } from "vitest";
import { callsOf, fake, newRequest, type Answer, type Query } from "./fake-db.test-helper";
import type { MainWamContext } from "./gate";
import { MEALS, type Meal, type MealsMenu } from "@/lib/main-wam/makan";

/* Vote menu makan on the server: who sees it, what may be saved, and Admin's board. Made-up people only. */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./people", () => ({ mainWamPeople: async () => new Map([["p1", { id: "p1", name: "Rani", fullName: "Rani Contoh", department: "CoE" }], ["p2", { id: "p2", name: "Bima", fullName: "=Bima Contoh", department: " HR " }]]) }));
vi.mock("./notes", () => ({ sendMainWamNote: vi.fn(), trySendMainWamNote: vi.fn(), mainWamAudience: vi.fn() }));
vi.mock("../main-wam-visibility", () => ({ mainWamHidden: async () => false, mainWamHiddenShared: async () => false }));

const server = await import("./makan");
const NOW = new Date("2026-12-30T03:00:00Z");
const LATE = new Date("2026-12-31T16:59:00Z");
const as = (id: string, mode = "semua") => ({ viewer: { id }, settings: { migrated: true, mode } }) as unknown as MainWamContext;
const DAY1 = { "d1-makanan": "nasi-campur-ayam", "d1-minuman": "jeruk", "d1-suhu": "panas" };

let vote: { active: boolean; closes_at: string; menu: MealsMenu | null; menu_version: number } | null;
let noMenuYet: boolean;
let raced: boolean;
let picks: { employee_id: string; question: string; option: string }[];
let missing: boolean;
let broken: boolean;
const saved = () => fake.queries.filter(q => q.calls.some(call => call[0] === "upsert" || call[0] === "update"));

function answer(q: Query): Answer {
  if (missing && q.table.startsWith("mw_meal")) return { error: { code: "PGRST205", message: "Could not find the table 'public.mw_meal_vote'" } };
  if (broken) return { error: { code: "57014", message: "timeout" } };
  if (q.table === "mw_meal_vote" && noMenuYet && callsOf(q, "select").some(call => String(call[0]).includes("menu"))) return { error: { code: "42703", message: "column mw_meal_vote.menu does not exist" } };
  if (q.table === "mw_meal_vote" && raced && callsOf(q, "update").length) return { data: [] };
  const mine = callsOf(q, "eq").find(call => call[0] === "employee_id")?.[1];
  switch (q.table) {
    case "mw_meal_vote": return { data: vote ? [vote] : [] };
    case "mw_meal_picks": return { data: picks.filter(row => !mine || row.employee_id === mine) };
    case "mw_group_members": return { data: ["p1", "p2"].filter(id => !mine || id === mine).map(employee_id => ({ employee_id })) };
    default: return { data: [] };
  }
}

beforeEach(() => {
  newRequest(false); fake.answer = answer; missing = false; broken = false; noMenuYet = false; raced = false;
  vote = { active: true, closes_at: "2026-12-31T16:59:00+00:00", menu: null, menu_version: 0 };
  picks = Object.entries(DAY1).map(([question, option]) => ({ employee_id: "p1", question, option }));
});

describe("the vote as a person sees it", () => {
  it("has my own picks, and closes on time", async () => {
    expect(await server.mealsForMe(as("p1"), NOW)).toEqual({ closesAt: "2026-12-31T16:59:00+00:00", closed: false, menu: MEALS, picks: DAY1, again: {} });
    expect((await server.mealsForMe(as("p2"), NOW))?.picks).toEqual({});
    expect((await server.mealsForMe(as("p1"), LATE))?.closed).toBe(true);
  });
  it("is not there when hidden, for someone outside the kelompok, or before the migration", async () => {
    expect(await server.mealsForMe(as("intern"), NOW)).toBeNull();
    expect(await server.mealsForMe(as("intern", "uji"), NOW)).not.toBeNull();
    vote!.active = false;
    expect(await server.mealsForMe(as("p1"), NOW)).toBeNull();
    missing = true;
    expect(await server.mealsForMe(as("p1"), NOW)).toBeNull();
  });
  it("never breaks Beranda", async () => {
    broken = true;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await server.mealsForHome(as("p1"), NOW)).toBeNull();
  });
});

describe("saving", () => {
  it("writes one meal for me, and answers with everything I chose", async () => {
    const view = await server.saveMeal(as("p1"), { meal: "d2", picks: { "d2-menu-1": "ayam-geprek", "d2-menu-2": "sosis-bakar" } }, NOW);
    expect(view.picks).toEqual({ ...DAY1, "d2-menu-1": "ayam-geprek", "d2-menu-2": "sosis-bakar" });
    expect(callsOf(saved()[0], "upsert")[0]).toEqual([[
      { question: "d2-menu-1", option: "ayam-geprek", employee_id: "p1", picked_at: NOW.toISOString() }, { question: "d2-menu-2", option: "sosis-bakar", employee_id: "p1", picked_at: NOW.toISOString() }],
    { onConflict: "employee_id,question" }]);
  });
  it("refuses a closed vote, a hidden one, and an answer that is not whole", async () => {
    await expect(server.saveMeal(as("p1"), { meal: "d1", picks: DAY1 }, LATE)).rejects.toMatchObject({ status: 409 });
    await expect(server.saveMeal(as("p1"), { meal: "d1", picks: { "d1-makanan": "nasi-campur-ayam" } }, NOW)).rejects.toMatchObject({ status: 422 });
    await expect(server.saveMeal(as("intern"), { meal: "d1", picks: DAY1 }, NOW)).rejects.toMatchObject({ status: 404 });
    expect(saved()).toHaveLength(0);
  });
});

describe("Admin", () => {
  it("counts everyone and names who has not chosen", async () => {
    const board = await server.mealsBoard(as("x", "uji").settings, NOW);
    expect(board).toMatchObject({ migrated: true, active: true, closed: false, testing: true, outside: 0 });
    expect(board.people.map(person => person.picks[0])).toEqual(["", "Nasi Campur Ayam, Jeruk panas"]);
    missing = true;
    expect((await server.mealsBoard(as("x").settings, NOW)).migrated).toBe(false);
  });
  it("changes the switch or the closing time, never to a time that has passed", async () => {
    await server.setMeals(as("x").settings, { active: false }, NOW);
    expect(callsOf(saved()[0], "update")[0]).toEqual([{ active: false, updated_at: NOW.toISOString() }]);
    await expect(server.setMeals(as("x").settings, { closesAt: "2026-12-29T03:00:00Z" }, NOW)).rejects.toMatchObject({ status: 422 });
    await expect(server.setMeals(as("x").settings, { closesAt: "2027-02-01T03:00:00Z" }, NOW)).rejects.toMatchObject({ status: 422 });
    missing = true;
    await expect(server.setMeals(as("x").settings, { active: true }, NOW)).rejects.toMatchObject({ status: 503 });
  });
  it("downloads one row per peserta, a name never read as a formula", async () => {
    const { filename, csv } = await server.mealsCsv(as("x").settings, NOW);
    expect(filename).toBe("menu-makan-2026-12-30.csv");
    const lines = csv.slice(1).trim().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("Makan Malam Day 1 (Warung Khas Jawa 1985)");
    expect(lines[1]).toBe(`"'=Bima Contoh","HR","Belum memilih","Belum memilih","Belum memilih"`);
  });
});

describe("the menu changed in Admin", () => {
  const settings = as("x").settings;
  const noAyam: Meal = { ...MEALS[0], groups: [{ ...MEALS[0].groups[0], options: MEALS[0].groups[0].options.slice(1) }, MEALS[0].groups[1]] };
  const save = (more: Partial<{ meal: Meal; version: number; accept: number }> = {}) => server.setMealMenu(settings, { meal: noAyam, version: 0, accept: 0, ...more }, NOW);

  it("is not saved before Admin has seen who must choose again", async () => {
    expect(await save()).toEqual({ saved: false, affected: [{ id: "p1", name: "Rani Contoh", before: "Nasi Campur Ayam, Jeruk panas" }] });
    expect(saved()).toHaveLength(0);
    expect(await save({ accept: 1 })).toMatchObject({ saved: true });
    const [written] = callsOf(saved()[0], "update")[0] as [{ menu: MealsMenu; menu_version: number }];
    expect(written.menu_version).toBe(1);
    expect(written.menu[0].groups[0].options.find(option => option.id === "nasi-campur-ayam")?.gone).toBe(true);
    expect(callsOf(saved()[0], "eq")).toContainEqual(["menu_version", 0]);
  });
  it("is refused when someone else changed it meanwhile, or before its migration", async () => {
    await expect(save({ version: 3 })).rejects.toMatchObject({ status: 409 });
    raced = true;
    await expect(save({ accept: 1 })).rejects.toMatchObject({ status: 409 });
    noMenuYet = true;
    await expect(save()).rejects.toMatchObject({ status: 503 });
  });
  it("leaves the vote as it was before its migration", async () => {
    noMenuYet = true;
    expect((await server.mealsForMe(as("p1"), NOW))?.picks).toEqual(DAY1);
    expect(await server.mealsBoard(settings, NOW)).toMatchObject({ migrated: true, editable: false });
  });
  it("is what the peserta see and may choose, with word of what they had", async () => {
    await save({ accept: 1 });
    vote!.menu = (callsOf(saved()[0], "update")[0] as [{ menu: MealsMenu }])[0].menu; vote!.menu_version = 1;
    const mine = await server.mealsForMe(as("p1"), NOW);
    expect(mine?.menu[0].groups[0].options.map(option => option.id)).toEqual(["nasi-campur-daging-bali"]);
    expect(mine?.again).toEqual({ d1: "Nasi Campur Ayam, Jeruk panas" });
    await expect(server.saveMeal(as("p1"), { meal: "d1", picks: DAY1 }, NOW)).rejects.toMatchObject({ status: 422 });
    expect((await server.saveMeal(as("p1"), { meal: "d1", picks: { ...DAY1, "d1-makanan": "nasi-campur-daging-bali" } }, NOW)).again).toEqual({});
    expect((await server.mealsCsv(settings, NOW)).csv).toContain("Perlu memilih lagi (sebelumnya: Nasi Campur Ayam, Jeruk panas)");
  });
  it("never falls back to another menu when the stored one cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vote!.menu = [{ id: "d1" }] as unknown as MealsMenu;
    await expect(server.mealsForMe(as("p1"), NOW)).rejects.toMatchObject({ status: 503 });
  });
});

describe("a photo for a dish", () => {
  it("is refused when it is empty, too big or not a picture", async () => {
    await expect(server.addMealPhoto(new Uint8Array())).rejects.toMatchObject({ status: 422 });
    await expect(server.addMealPhoto(new Uint8Array(server.MEAL_PHOTO_MAX_BYTES + 1))).rejects.toMatchObject({ status: 413 });
    await expect(server.addMealPhoto(new TextEncoder().encode("<svg onload=alert(1)>"))).rejects.toMatchObject({ status: 415 });
  });
});
