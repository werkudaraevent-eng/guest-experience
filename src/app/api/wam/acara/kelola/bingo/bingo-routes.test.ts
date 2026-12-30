import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Night Bingo's APIs: the participant's photo steps and the panitia's review. Each asks for the signed-in
 * person first, the panitia ones for the role (a peserta or BOD gets 404, the same answer as "not there"),
 * a change must come from this site, and input is validated before any work. The work is mocked; made-up
 * people only.
 */

const state = vi.hoisted(() => ({ signedIn: true, roles: [] as string[], calls: [] as string[] }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/main-wam/gate", async () => {
  const { ServiceError: Refusal } = await import("@/lib/server/config");
  const { allOpened } = await import("@/lib/server/main-wam/kunci.test-helper");
  return {
    requireMainWamApi: async () => {
      if (!state.signedIn) throw new Refusal(401, "Masuk dulu.");
      return { viewer: { id: "22222222-2222-4222-8222-222222222222", name: "Sekar", roles: state.roles }, settings: { migrated: true, modules: {}, moduleConfig: allOpened() } };
    },
  };
});
// The real role check (apiOnlyFor, moduleAllows "kelola"); the rate limit is stubbed.
vi.mock("@/lib/server/main-wam/panitia/common", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/server/main-wam/panitia/common")>()), limitPerPerson: async () => undefined }));
vi.mock("@/lib/server/http", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/server/http")>()), enforceRateLimit: async () => undefined, enforcePersonRateLimit: async () => undefined }));
vi.mock("@/lib/server/supabase/admin", () => ({ createPrivilegedClient: () => { throw new Error("no database in this test"); } }));
vi.mock("@/lib/server/main-wam/bingo", () => ({
  bingoBoard: async () => { state.calls.push("board"); return { mode: "nyata", group: null, cells: [], maxRetries: 5, canSubmit: false }; },
  startBingoPhoto: async () => { state.calls.push("start"); return { key: "k", uploadUrl: "https://r2.example/up", token: "t" }; },
  confirmBingoPhoto: async () => { state.calls.push("confirm"); return { cell: {}, status: "ditinjau" }; },
  bingoReview: async () => { state.calls.push("review"); return { mode: "nyata", items: [], reasons: [], sahCells: 0, groups: 0 }; },
  reviewBingoSubmission: async (_context: unknown, id: string, input: { action: string }) => { state.calls.push(`${input.action}:${id.slice(0, 4)}`); return { id, status: input.action }; },
  bingoPhotoAddress: async () => "https://r2.example/view",
}));
vi.mock("@/lib/server/main-wam/bingo-buka", () => ({ setBingoGate: async (action: string) => { state.calls.push(action); } }));

const SUB = "33333333-3333-4333-8333-333333333333";
const CELL = "44444444-4444-4444-8444-444444444444";
const ORIGIN = "https://journey.test";
const req = (body?: unknown, origin = ORIGIN) => new Request(`${ORIGIN}/api/x`, {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});
const params = (id: string) => ({ params: Promise.resolve({ id }) });

const unggah = await import("../../bingo/foto/unggah/route");
const kirim = await import("../../bingo/foto/kirim/route");
const queue = await import("./route");
const decide = await import("./[id]/route");
const photo = await import("./[id]/foto/route");

beforeEach(() => { state.signedIn = true; state.roles = []; state.calls = []; });

describe("the participant's Bingo photo API", () => {
  it("asks to sign in first", async () => {
    state.signedIn = false;
    expect((await unggah.POST(req({ cellId: CELL, size: 100 }))).status).toBe(401);
    expect(state.calls).toEqual([]);
  });

  it("starts and sends a valid photo from this site", async () => {
    expect((await unggah.POST(req({ cellId: CELL, size: 100 }))).status).toBe(200);
    expect((await kirim.POST(req({ cellId: CELL, size: 100, key: "k", token: `1767000000.${"a".repeat(64)}` }))).status).toBe(200);
    expect(state.calls).toEqual(["start", "confirm"]);
  });

  it("refuses another site, an unknown square and an oversized file, before any work", async () => {
    expect((await unggah.POST(req({ cellId: CELL, size: 100 }, "https://lain.test"))).status).toBe(403);
    expect((await unggah.POST(req({ cellId: "b-01", size: 100 }))).status).toBe(422);
    expect((await unggah.POST(req({ cellId: CELL, size: 5_000_000 }))).status).toBe(422);
    expect((await kirim.POST(req({ cellId: CELL, size: 100, key: "k", token: "x" }))).status).toBe(422);
    expect(state.calls).toEqual([]);
  });
});

describe("the panitia's Bingo review API", () => {
  it("does not exist for a peserta or a BOD", async () => {
    for (const roles of [[], ["peserta"], ["bod"]]) {
      state.roles = roles;
      expect((await queue.GET()).status).toBe(404);
      expect((await queue.POST(req({ action: "tutup" }))).status).toBe(404);
      expect((await decide.POST(req({ action: "sah" }), params(SUB))).status).toBe(404);
      expect((await photo.GET(req(), params(SUB))).status).toBe(404);
    }
    expect(state.calls).toEqual([]);
  });

  it("lets the panitia read the queue, approve, and ask again with a reason", async () => {
    state.roles = ["panitia"];
    expect((await queue.GET()).status).toBe(200);
    expect((await decide.POST(req({ action: "sah" }), params(SUB))).status).toBe(200);
    expect((await decide.POST(req({ action: "ulangi", reason: "Foto gelap" }), params(SUB))).status).toBe(200);
    expect((await photo.GET(req(), params(SUB))).status).toBe(302);
    expect(state.calls).toEqual(["review", "sah:3333", "ulangi:3333"]);
  });

  it("asks for a reason with ulangi, and refuses another site or an unknown id", async () => {
    state.roles = ["panitia"];
    expect((await decide.POST(req({ action: "ulangi" }), params(SUB))).status).toBe(422);
    expect((await decide.POST(req({ action: "sah" }, "https://lain.test"), params(SUB))).status).toBe(403);
    expect((await decide.POST(req({ action: "sah" }), params("nb-1"))).status).toBe(404);
    expect(state.calls).toEqual([]);
  });

  it("lets the panitia open and close the game, from this site only", async () => {
    state.roles = ["panitia"];
    expect((await queue.POST(req({ action: "tutup" }))).status).toBe(200);
    expect((await queue.POST(req({ action: "buka" }))).status).toBe(200);
    expect(state.calls).toEqual(["tutup", "review", "buka", "review"]);
    expect((await queue.POST(req({ action: "hapus" }))).status).toBe(422);
    expect((await queue.POST(req({ action: "tutup" }, "https://lain.test"))).status).toBe(403);
    expect(state.calls).toHaveLength(4);
  });
});
