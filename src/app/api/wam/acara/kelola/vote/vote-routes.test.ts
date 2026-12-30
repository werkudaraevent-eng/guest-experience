import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Vote umum's APIs (21b): the participant's read and ballot, the panitia's board and Buka/Tutup.
 * Each asks for the signed-in person first, the panitia ones for the role (a peserta or BOD gets 404),
 * a change must come from this site, and input is validated before any work. The work is mocked;
 * made-up people only.
 */

const state = vi.hoisted(() => ({ signedIn: true, roles: [] as string[], calls: [] as string[] }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/main-wam/gate", async () => {
  const { ServiceError: Refusal } = await import("@/lib/server/config");
  const { allOpened } = await import("@/lib/server/main-wam/kunci.test-helper");
  return {
    requireMainWamApi: async () => {
      if (!state.signedIn) throw new Refusal(401, "Masuk dulu.");
      return { viewer: { id: "22222222-2222-4222-8222-222222222222", name: "Rani", roles: state.roles }, settings: { migrated: true, modules: {}, moduleConfig: allOpened() } };
    },
  };
});
vi.mock("@/lib/server/main-wam/peserta/limit", () => ({ limitPerson: async () => undefined }));
// The real role check (apiOnlyFor → moduleAllows "kelola"); its client is never asked for here.
vi.mock("@/lib/server/supabase/admin", () => ({ createPrivilegedClient: () => { throw new Error("no database in this test"); } }));
vi.mock("@/lib/server/main-wam/vote", () => ({
  voteForMe: async () => { state.calls.push("read"); return { vote: null, migrated: true, demo: false }; },
  castBallot: async (_context: unknown, input: { scores: unknown[] }) => { state.calls.push(`ballot:${input.scores.length}`); return { vote: null, migrated: true, demo: false }; },
  voteBoard: async () => { state.calls.push("board"); return { sessions: [], totalVoters: 0, migrated: true, demo: false }; },
  saveVote: async (input: { title: string }) => { state.calls.push(`save:${input.title}`); return { id: "x", status: "menunggu" }; },
  controlVote: async (input: { action: string }) => { state.calls.push(`control:${input.action}`); return { sessions: [], totalVoters: 0, migrated: true, demo: false }; },
}));

const SESSION = "11111111-1111-4111-8111-111111111111";
const OPTION = "44444444-4444-4444-8444-444444444444";
const ORIGIN = "https://journey.test";
const req = (method: string, body?: unknown, origin = ORIGIN) => new Request(`${ORIGIN}/api/x`, {
  method, headers: { origin, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});

const peserta = await import("../../vote/route");
const panitia = await import("./route");

beforeEach(() => { state.signedIn = true; state.roles = []; state.calls = []; });

describe("the participant's vote API", () => {
  it("asks to sign in first", async () => {
    state.signedIn = false;
    expect((await peserta.GET()).status).toBe(401);
    expect((await peserta.POST(req("POST", { sessionId: SESSION, scores: [{ optionId: OPTION, score: 3 }] }))).status).toBe(401);
    expect(state.calls).toEqual([]);
  });

  it("reads, and saves a valid ballot from this site", async () => {
    expect((await peserta.GET()).status).toBe(200);
    expect((await peserta.POST(req("POST", { sessionId: SESSION, scores: [{ optionId: OPTION, score: 3 }] }))).status).toBe(200);
    expect(state.calls).toEqual(["read", "ballot:1"]);
  });

  it("refuses another site, and a score outside 1 to 5 or an unknown id, before any work", async () => {
    expect((await peserta.POST(req("POST", { sessionId: SESSION, scores: [{ optionId: OPTION, score: 3 }] }, "https://lain.test"))).status).toBe(403);
    expect((await peserta.POST(req("POST", { sessionId: SESSION, scores: [{ optionId: OPTION, score: 6 }] }))).status).toBe(422);
    expect((await peserta.POST(req("POST", { sessionId: SESSION, scores: [{ optionId: OPTION, score: 0 }] }))).status).toBe(422);
    expect((await peserta.POST(req("POST", { sessionId: "vt-1", scores: [{ optionId: OPTION, score: 3 }] }))).status).toBe(422);
    expect((await peserta.POST(req("POST", { sessionId: SESSION, scores: [] }))).status).toBe(422);
    expect(state.calls).toEqual([]);
  });
});

describe("the panitia's vote API", () => {
  it("does not exist for a peserta or a BOD", async () => {
    for (const roles of [[], ["peserta"], ["bod"]]) {
      state.roles = roles;
      expect((await panitia.GET()).status).toBe(404);
      expect((await panitia.POST(req("POST", { id: SESSION, action: "buka" }))).status).toBe(404);
    }
    expect(state.calls).toEqual([]);
  });

  it("reads the board and opens or closes a session for the panitia", async () => {
    state.roles = ["panitia"];
    expect((await panitia.GET()).status).toBe(200);
    expect((await panitia.POST(req("POST", { id: SESSION, action: "buka" }))).status).toBe(200);
    expect((await panitia.POST(req("POST", { id: SESSION, action: "tutup" }))).status).toBe(200);
    expect(state.calls).toEqual(["board", "control:buka", "control:tutup"]);
  });

  it("saves a vote for the panitia only, from this site, with the same checks as Admin", async () => {
    const vote = { title: "Yel-yel", description: "", durationMin: 5, options: [{ label: "A" }, { label: "B" }], settings: { turns: false, bodWeight: null, criteria: { list: [], even: true } } };
    state.roles = ["peserta"];
    expect((await panitia.PUT(req("PUT", vote))).status).toBe(404);
    state.roles = ["panitia"];
    expect((await panitia.PUT(req("PUT", vote, "https://lain.test"))).status).toBe(403);
    expect((await panitia.PUT(req("PUT", { ...vote, options: [{ label: "A" }] }))).status).toBe(422);
    expect((await panitia.PUT(req("PUT", { ...vote, status: "dibuka" }))).status).toBe(422);
    expect(state.calls).toEqual([]);
    expect((await panitia.PUT(req("PUT", vote))).status).toBe(200);
    expect(state.calls).toEqual(["save:Yel-yel", "board"]);
  });

  it("refuses another site and an unknown action", async () => {
    state.roles = ["panitia"];
    expect((await panitia.POST(req("POST", { id: SESSION, action: "buka" }, "https://lain.test"))).status).toBe(403);
    expect((await panitia.POST(req("POST", { id: SESSION, action: "hapus" }))).status).toBe(422);
    expect(state.calls).toEqual([]);
  });
});
