import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultSettings } from "@/lib/main-wam/settings";
import { PUBLISHED_ANSWER_KEYS } from "@/lib/main-wam/teman";
import type { MainWamSettings, MainWamViewer, ViewerRoom } from "@/lib/main-wam/types";

/*
 * Kamar → teman sekamar: GET /api/wam/acara/kamar/[id], through the real gate and the real loader. Nobody
 * signed in → 401; someone not in the viewer's room, oneself, or an unknown id → 404 (one answer); a roommate →
 * 200 with only what colleagueOf gives (answers marked `rekan`); not filled in → 200 with `filled: false`.
 */

const state = vi.hoisted(() => ({
  settings: null as unknown as MainWamSettings, viewer: null as MainWamViewer | null, room: null as ViewerRoom | null,
  profile: null as null | { person: { id: string; name: string; department: string }; card: unknown; answers: { key: string; prompt: string; lines: string[] }[] },
  habits: [] as { key: string; lines: string[] }[] | null, asked: [] as string[],
  active: true, demo: false, limited: 0, mbti: new Map<string, string>() as Map<string, string> | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "x".repeat(40) }));
vi.mock("@/lib/server/main-wam/settings", () => ({ readMainWamSettings: async () => state.settings }));
vi.mock("@/lib/server/main-wam/viewer", () => ({ mainWamViewer: async () => state.viewer, testsMainWam: async () => false, viewerRoom: async () => state.room }));
vi.mock("@/lib/server/pra-wam/session", () => ({ currentMember: async () => state.viewer }));
vi.mock("@/lib/server/main-wam/modul/rate", () => ({ limitPerson: async () => { state.limited += 1; } }));
vi.mock("@/lib/server/main-wam/people", () => ({
  mainWamPeople: async () => new Map([
    ["mate-1", { id: "mate-1", name: "Sari Panjang Sekali Namanya", department: "HRGA", photo: "/foto/sari.jpg", active: state.active }],
    ["mate-2", { id: "mate-2", name: "Dewi", department: "CoE", photo: null, active: true }],
    ["outsider", { id: "outsider", name: "Orang Luar", department: "Finance", photo: null, active: true }],
  ]),
}));
vi.mock("@/lib/server/main-wam/demo", () => ({
  demoOn: async () => state.demo,
  demoPlaceFor: () => ({ group: null, room: { id: "r", name: "208", kind: "", floor: "", note: "", people: [{ id: "me", name: "Rani", department: "CoE", me: true }, { id: "demo-1", name: "Sari", department: "HRGA", me: false }, { id: "demo-2", name: "Dewi", department: "CoE", me: false }] } }),
}));
vi.mock("@/lib/server/pra-wam/questionnaire", () => ({ currentForm: async () => ({ id: "form-1" }) }));
vi.mock("@/lib/server/pra-wam/colleagues", () => ({ colleagueOf: async () => state.profile, choicesOf: async (_form: unknown, id: string, keys: string[]) => { state.asked.push(id); if (!state.habits) throw new Error("putus"); return state.habits.filter(item => keys.includes(item.key)); } }));
vi.mock("@/lib/server/pra-wam/invitation-seats", () => ({ mbtiOf: async () => { if (!state.mbti) throw new Error("putus"); return state.mbti; } }));

const ORIGIN = "https://journey.test";
const get = (id: string) => import("./route").then(route => route.GET(new Request(`${ORIGIN}/api/wam/acara/kamar/${id}`), { params: Promise.resolve({ id }) }));
const body = async (response: Response) => (await response.json()) as { ok: boolean; data?: { view: { person: { name: string; photo: string | null }; mbti: string | null; card: { name: string; kind: string; tier: string; face: unknown } | null; answers: { key: string; prompt: string; lines: string[] }[]; habits: { key: string; lines: string[] }[]; filled: boolean } } };

const viewer = (): MainWamViewer => ({ id: "me", name: "Rani", fullName: "Rani Contoh", department: "CoE", photo: null, roles: [], tester: false, group: null, room: null });
const room = (): ViewerRoom => ({ id: "r", name: "208", kind: "Triple", floor: "", note: "", people: [
  { id: "me", name: "Rani", department: "CoE", me: true }, { id: "mate-1", name: "Sari", department: "HRGA", me: false }, { id: "mate-2", name: "Dewi", department: "CoE", me: false },
] });
const card = {
  serial: 7, trial: false, figure: null, colors: ["#111111", "#222222"], background: { number: 1, name: "Latar", image: null }, stickers: [],
  character: { name: "Penjelajah", class: "Penjelajah", figure: "", image: null }, tier: { key: "rare", name: "Rare", color: "#449DFF", sort: 2, odds: 1800 },
  // What a card may carry beside its front: none of it may reach a roommate.
  reason: "RAHASIA alasan", match: { items: [], role: ["RAHASIA peran"] }, vouchers: [{ id: "RAHASIA tiket" }], dna: "RAHASIA dna",
};
const profile = (answers: { key: string; prompt: string; lines: string[] }[]) => ({ person: { id: "mate-1", name: "Sari", department: "HRGA" }, card, answers });

beforeEach(() => {
  state.settings = { ...defaultSettings(), migrated: true, mode: "semua" };
  state.viewer = viewer(); state.room = room(); state.profile = profile([]); state.active = true; state.demo = false; state.limited = 0; state.habits = []; state.asked = []; state.mbti = new Map([["mate-1", "INFP"], ["mate-2", "ISTJ"], ["outsider", "ENTJ"]]);
});

describe("GET /api/wam/acara/kamar/[id]", () => {
  it("asks to sign in first: 401", async () => {
    state.viewer = null;
    expect((await get("mate-1")).status).toBe(401);
  });

  it("is 404 for someone not in my room, for myself and for an unknown id: one answer, nothing leaks", async () => {
    for (const id of ["outsider", "me", "nobody"]) {
      const response = await get(id);
      expect(response.status, id).toBe(404);
      expect(JSON.stringify(await response.json())).not.toMatch(/Orang Luar|Finance|ENTJ/);
    }
  });

  it("is 404 when I have no room yet, and for a roommate who is no longer active", async () => {
    state.room = null;
    expect((await get("mate-1")).status).toBe(404);
    state.room = room(); state.active = false;
    expect((await get("mate-1")).status).toBe(404);
  });

  it("opens a roommate: the head, the card, the answers colleagues may see (only the published questions, all of them)", async () => {
    // "9" (sleeping habits) and a new question are not on the list, even when someone opened them to colleagues in Admin.
    const asked = [...PUBLISHED_ANSWER_KEYS, "9", "baru"].map(key => ({ key, prompt: `Tanya ${key}`, lines: [`Jawab ${key}`] }));
    state.profile = profile([{ key: "1", prompt: "Nama", lines: ["Sari"] }, { key: "2", prompt: "Departemen", lines: ["HRGA"] }, ...asked]);
    const response = await get("mate-1");
    expect(response.status).toBe(200);
    const { view } = (await body(response)).data!;
    expect(state.limited).toBe(1);
    expect(view.filled).toBe(true);
    expect(view.person).toMatchObject({ name: "Sari Panjang Sekali Namanya", photo: "/foto/sari.jpg" });
    expect(view.card).toEqual({ name: "Penjelajah", kind: "Penjelajah", tier: "Rare", face: {
      serial: 7, trial: false, figure: null, colors: ["#111111", "#222222"], background: { image: null }, stickers: [],
      character: { name: "Penjelajah", class: "Penjelajah", image: null }, tier: { key: "rare", name: "Rare", color: "#449DFF", sort: 2 },
    } });
    expect(JSON.stringify(view)).not.toContain("RAHASIA");
    expect(view.answers.map(answer => answer.key)).toEqual([...PUBLISHED_ANSWER_KEYS]);
    expect(view.mbti).toBe("INFP");
  });

  it("adds how a roommate shares a room, to a roommate only: not in Tokoh teman, and not read for anyone else", async () => {
    state.habits = [{ key: "11", lines: ["Tidak merokok, keberatan"] }, { key: "7", lines: ["Sebelum 22.00"] }, { key: "16", lines: ["RAHASIA kesehatan"] }];
    const { view } = (await body(await get("mate-1"))).data!;
    expect(view.habits).toEqual([{ key: "7", lines: ["Sebelum 22.00"] }, { key: "11", lines: ["Tidak merokok, keberatan"] }]);
    expect(JSON.stringify(view)).not.toContain("RAHASIA");
    state.asked = [];
    expect((await get("outsider")).status).toBe(404);
    const { loadColleague } = await import("@/lib/server/main-wam/peserta/roommate");
    expect(await loadColleague("mate-1")).toMatchObject({ filled: true, habits: [] });
    expect(state.asked).toEqual([]);
    state.habits = null;
    expect((await body(await get("mate-1"))).data!.view).toMatchObject({ filled: true, habits: [] });
  });

  it("still opens when the MBTI cannot be read, or when there is none", async () => {
    for (const mbti of [null, new Map<string, string>()]) {
      state.mbti = mbti;
      const response = await get("mate-1");
      expect(response.status).toBe(200);
      expect((await body(response)).data!.view).toMatchObject({ mbti: null, filled: true });
    }
  });

  it("only passes what colleagueOf returns: nothing but key, prompt and lines of an answer, no contact data", async () => {
    state.profile = profile([{ key: "17", prompt: "Hobi?", lines: ["Musik"], value: "rahasia", phone: "0811" } as never]);
    const text = JSON.stringify(await (await get("mate-1")).json());
    expect(text).toContain("Musik");
    expect(text).not.toMatch(/rahasia|0811/);
  });

  it("says they have not filled in when there is no card: 200, filled false, still the head", async () => {
    state.profile = null;
    const response = await get("mate-2");
    expect(response.status).toBe(200);
    const { view } = (await body(response)).data!;
    expect(view).toMatchObject({ filled: false, mbti: "ISTJ", card: null, answers: [], person: { name: "Dewi" } });
  });

  it("gives sample profiles in Mode demo when there is no real room (the first filled in, the second not)", async () => {
    state.room = null; state.demo = true;
    const first = (await body(await get("demo-1"))).data!.view;
    const second = (await body(await get("demo-2"))).data!.view;
    expect(first.filled).toBe(true);
    expect(first.answers.length).toBeGreaterThan(0);
    expect(second.filled).toBe(false);
    expect((await get("outsider")).status).toBe(404);
  });
});
