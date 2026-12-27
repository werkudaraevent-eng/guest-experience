import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Pilihan peserta's APIs (21c): a person's list, one choice and the answer; the panitia's results,
 * Tutup, Ingatkan and the download. Each asks for the signed-in person first, the panitia ones for
 * the role (a peserta gets 404), a change must come from this site, input is validated before any
 * work. The work itself is mocked; made-up people only.
 */

const state = vi.hoisted(() => ({ signedIn: true, roles: [] as string[], calls: [] as string[] }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/main-wam/gate", async () => {
  const { ServiceError: Refusal } = await import("@/lib/server/config");
  return {
    requireMainWamApi: async () => {
      if (!state.signedIn) throw new Refusal(401, "Masuk dulu.");
      return { viewer: { id: "22222222-2222-4222-8222-222222222222", name: "Rani", roles: state.roles }, settings: { migrated: true, modules: {} } };
    },
  };
});
vi.mock("@/lib/server/main-wam/peserta/limit", () => ({ limitPerson: async () => undefined }));
vi.mock("@/lib/server/main-wam/panitia/common", async () => {
  const { ServiceError: Refusal } = await import("@/lib/server/config");
  return {
    apiOnlyFor: <T extends { viewer: { roles: string[] } }>(context: T) => { if (!context.viewer.roles.includes("panitia")) throw new Refusal(404, "Halaman tidak ditemukan."); return context; },
    limitPerPerson: async () => undefined,
  };
});
const view = { id: "c1", title: "Makan malam" };
vi.mock("@/lib/server/main-wam/pilihan", async () => {
  const { ServiceError: Refusal } = await import("@/lib/server/config");
  return {
    choicesForMe: async () => { state.calls.push("list"); return { migrated: true, choices: [view] }; },
    choiceForMe: async (_context: unknown, id: string) => { state.calls.push(`one:${id}`); return id === MISSING ? null : view; },
    answerChoice: async (_context: unknown, id: string, input: { optionIds: string[] }) => {
      state.calls.push(`answer:${input.optionIds.length}`);
      if (id === MISSING) throw new Refusal(409, "Pilihan sudah ditutup.");
      return view;
    },
    choiceResults: async () => { state.calls.push("results"); return { migrated: true, choices: [] }; },
    choiceResult: async (_context: unknown, id: string) => { state.calls.push("result"); return id === MISSING ? null : { id }; },
    closeChoice: async (_context: unknown, id: string) => { state.calls.push("close"); return { id, closed: true }; },
    activateChoice: async (_context: unknown, id: string, notify: boolean) => { state.calls.push(`on:${notify}`); return { result: { id, active: true }, notified: notify ? 4 : null }; },
    deactivateChoice: async (_context: unknown, id: string) => { state.calls.push("off"); return { id, active: false }; },
    clearChoice: async (_context: unknown, id: string) => { state.calls.push("clear"); return { id, answered: 0 }; },
    editChoice: async (_context: unknown, id: string, input: { total: number | null }) => { state.calls.push(`edit:${input.total}`); return { id, total: input.total }; },
    remindChoice: async () => { state.calls.push("remind"); return { count: 4 }; },
    choiceCsv: async () => { state.calls.push("csv"); return { filename: "pilihan-makan-malam-2027-01-05.csv", csv: "\uFEFF\"Pilihan\"\r\n" }; },
  };
});

const ID = "11111111-1111-4111-8111-111111111111";
const MISSING = "33333333-3333-4333-8333-333333333333";
const OPTION = "44444444-4444-4444-8444-444444444444";
const EDIT = { total: 58, closesAt: "2027-01-06T18:00:00+07:00", options: [{ id: OPTION, label: "Zumba", detail: "", stock: 12 }, { label: "Renang", detail: "", stock: 8 }] };
const ORIGIN = "https://journey.test";
const req = (method: string, body?: unknown, origin = ORIGIN) => new Request(`${ORIGIN}/api/x`, {
  method, headers: { origin, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});
const p = (id: string) => ({ params: Promise.resolve({ id }) });

const list = await import("./route");
const one = await import("./[id]/route");
const results = await import("../kelola/pilihan/route");
const manage = await import("../kelola/pilihan/[id]/route");
const remind = await import("../kelola/pilihan/[id]/ingatkan/route");
const download = await import("../kelola/pilihan/[id]/unduh/route");

beforeEach(() => { state.signedIn = true; state.roles = []; state.calls = []; });

describe("a person's choice APIs", () => {
  it("ask to sign in first", async () => {
    state.signedIn = false;
    expect((await list.GET()).status).toBe(401);
    expect((await one.GET(req("GET"), p(ID))).status).toBe(401);
    expect((await one.POST(req("POST", { optionIds: [OPTION] }), p(ID))).status).toBe(401);
    expect(state.calls).toEqual([]);
  });

  it("list, read one, and 404 for one that did not reach me or a bad id", async () => {
    expect(await (await list.GET()).json()).toMatchObject({ ok: true, data: { choices: [view] } });
    expect(await (await one.GET(req("GET"), p(ID))).json()).toMatchObject({ ok: true, data: { choice: view } });
    expect((await one.GET(req("GET"), p(MISSING))).status).toBe(404);
    expect((await one.GET(req("GET"), p("bukan-id"))).status).toBe(404);
  });

  it("save an answer from this site only, after validating it", async () => {
    const saved = await one.POST(req("POST", { optionIds: [OPTION] }), p(ID));
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ ok: true, data: { choice: view }, message: "Pilihanmu tersimpan." });
    expect((await one.POST(req("POST", { optionIds: [OPTION] }, "https://evil.example"), p(ID))).status).toBe(403);
    expect((await one.POST(req("POST", { optionIds: [] }), p(ID))).status).toBe(422);
    expect((await one.POST(req("POST", { optionIds: ["x"] }), p(ID))).status).toBe(422);
    expect(state.calls).toEqual(["answer:1"]);
    expect((await one.POST(req("POST", { optionIds: [OPTION] }), p(MISSING))).status).toBe(409);
  });
});

describe("the panitia's choice APIs", () => {
  it("do not exist for a peserta", async () => {
    expect((await results.GET()).status).toBe(404);
    expect((await manage.GET(req("GET"), p(ID))).status).toBe(404);
    expect((await manage.PATCH(req("PATCH", { action: "tutup" }), p(ID))).status).toBe(404);
    expect((await manage.PUT(req("PUT", EDIT), p(ID))).status).toBe(404);
    expect((await remind.POST(req("POST"), p(ID))).status).toBe(404);
    expect((await download.GET(req("GET"), p(ID))).status).toBe(404);
    expect(state.calls).toEqual([]);
  });

  it("list results, read one, close it, remind, and download a .csv", async () => {
    state.roles = ["panitia"];
    expect((await results.GET()).status).toBe(200);
    expect((await manage.GET(req("GET"), p(ID))).status).toBe(200);
    expect((await manage.GET(req("GET"), p(MISSING))).status).toBe(404);
    const closed = await manage.PATCH(req("PATCH", { action: "tutup" }), p(ID));
    expect(await closed.json()).toMatchObject({ ok: true, data: { result: { closed: true } }, message: "Pilihan ditutup." });
    expect((await manage.PATCH(req("PATCH", { action: "buka" }), p(ID))).status).toBe(422);
    const reminded = await remind.POST(req("POST"), p(ID));
    expect(await reminded.json()).toMatchObject({ ok: true, data: { count: 4 }, message: "Pengingat terkirim ke 4 orang." });
    const file = await download.GET(req("GET"), p(ID));
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(file.headers.get("content-disposition")).toBe('attachment; filename="pilihan-makan-malam-2027-01-05.csv"');
  });

  it("show it (with a notification only when asked), hide it, empty it, and save the quota", async () => {
    state.roles = ["panitia"];
    expect(await (await manage.PATCH(req("PATCH", { action: "aktif" }), p(ID))).json()).toMatchObject({ data: { result: { active: true }, notified: null } });
    expect(await (await manage.PATCH(req("PATCH", { action: "aktif", notify: true }), p(ID))).json()).toMatchObject({ data: { notified: 4 } });
    expect((await manage.PATCH(req("PATCH", { action: "nonaktif" }), p(ID))).status).toBe(200);
    expect((await manage.PATCH(req("PATCH", { action: "kosongkan" }), p(ID))).status).toBe(200);
    expect(await (await manage.PUT(req("PUT", EDIT), p(ID))).json()).toMatchObject({ data: { result: { total: 58 } }, message: "Kuota tersimpan." });
    expect((await manage.PUT(req("PUT", { ...EDIT, total: 0 }), p(ID))).status).toBe(422);
    expect(state.calls).toEqual(["on:false", "on:true", "off", "clear", "edit:58"]);
  });

  it("refuse a change from another site", async () => {
    state.roles = ["panitia"];
    expect((await manage.PUT(req("PUT", EDIT, "https://evil.example"), p(ID))).status).toBe(403);
    expect((await manage.PATCH(req("PATCH", { action: "tutup" }, "https://evil.example"), p(ID))).status).toBe(403);
    expect((await remind.POST(req("POST", undefined, "https://evil.example"), p(ID))).status).toBe(403);
    expect(state.calls).toEqual([]);
  });
});
