import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The panitia's "Persetujuan Misi" API: the same queue and decision as Admin WAM. Only a panitia reaches it
 * (a peserta or BOD: 404), a decision must come from this site, and a rejection needs its reason. The review
 * itself is mocked; made-up people only.
 */

const PERSON = "11111111-1111-4111-8111-111111111111";
const PANITIA = "22222222-2222-4222-8222-222222222222";
const ID = "33333333-3333-4333-8333-333333333333";
const state = vi.hoisted(() => ({ roles: [] as string[], misi: true, calls: [] as unknown[][] }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/main-wam/gate", () => ({
  requireMainWamApi: async () => ({ viewer: { id: "22222222-2222-4222-8222-222222222222", name: "Sekar", roles: state.roles }, settings: { migrated: true, modules: { misi: state.misi } } }),
}));
vi.mock("@/lib/server/main-wam/panitia/common", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/server/main-wam/panitia/common")>()), limitPerPerson: async () => undefined }));
vi.mock("@/lib/server/supabase/admin", () => ({ createPrivilegedClient: () => { throw new Error("no database in this test"); } }));
vi.mock("@/lib/server/main-wam/misi/admin", () => ({ proofRedirect: async () => "https://r2.example/view" }));
vi.mock("@/lib/server/main-wam/misi/read", () => ({ allMissions: async () => ({ data: [{ id: "m1", scope: "kelompok" }] }) }));
vi.mock("@/lib/server/main-wam/read", () => ({ listGroupsReal: async () => ({ data: [{ name: "OPUS", members: [{ employeeId: PERSON }] }] }) }));
vi.mock("@/lib/server/main-wam/misi/review", () => ({
  listReviewQueue: async () => {
    state.calls.push(["queue"]);
    const item = { missionId: "m1", missionTitle: "Foto lengkap", points: 80, person: "Rani Contoh", submittedAt: "2027-01-06T03:00:00Z", photo: "/x", tags: [{ name: "Sari Contoh" }], rules: [{ text: "Semua anggota" }] };
    return [{ ...item, id: ID, personId: PERSON }, { ...item, id: "lain", missionId: "m2", personId: "tanpa-kelompok", photo: null }];
  },
  decideReview: async (...args: unknown[]) => { state.calls.push(["decide", ...args]); return { status: "disetujui" }; },
}));

const queue = await import("./route");
const decision = await import("./[id]/route");
const photo = await import("./[id]/foto/route");
const ORIGIN = "https://journey.test";
const post = (body: unknown, origin = ORIGIN) => new Request(`${ORIGIN}/api/x`, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
const params = (id = ID) => ({ params: Promise.resolve({ id }) });

beforeEach(() => { state.roles = ["panitia"]; state.misi = true; state.calls = []; });

describe("Persetujuan Misi API", () => {
  it("shows a panitia the real queue, with the kelompok and whether it is a Misi kelompok or mandiri", async () => {
    const body = await (await queue.GET()).json() as { data: { items: unknown[] } };
    expect(body.data.items).toEqual([
      { id: ID, scope: "kelompok", title: "Foto lengkap", points: 80, person: "Rani Contoh", group: "OPUS", submittedAt: "2027-01-06T03:00:00Z", hasPhoto: true, tagged: ["Sari Contoh"], rules: ["Semua anggota"], note: "" },
      expect.objectContaining({ id: "lain", scope: "mandiri", group: "", hasPhoto: false }),
    ]);
  });

  it("saves the decision in the panitia's name", async () => {
    expect((await decision.POST(post({ status: "disetujui", note: "" }), params())).status).toBe(200);
    expect(state.calls[0]).toEqual(["decide", ID, PANITIA, { status: "disetujui", note: "" }]);
  });

  it("needs a reason to reject, this site and a real id", async () => {
    expect((await decision.POST(post({ status: "ditolak", note: "" }), params())).status).toBe(422);
    expect((await decision.POST(post({ status: "disetujui" }, "https://lain.example"), params())).status).toBe(403);
    expect((await decision.POST(post({ status: "disetujui" }), params("q-1"))).status).toBe(422);
    expect(state.calls).toEqual([]);
  });

  it.each([["peserta", [], true], ["BOD", ["bod"], true], ["a panitia while Misi is off", ["panitia"], false]] as const)("does not exist for %s", async (_who, roles, misi) => {
    state.roles = [...roles]; state.misi = misi;
    expect((await queue.GET()).status).toBe(404);
    expect((await decision.POST(post({ status: "disetujui" }), params())).status).toBe(404);
    expect((await photo.GET(new Request(ORIGIN), params())).status).toBe(404);
    expect(state.calls).toEqual([]);
  });

  it("opens the photo through a short-lived address", async () => {
    const response = await photo.GET(new Request(ORIGIN), params());
    expect([response.status, response.headers.get("location")]).toEqual([302, "https://r2.example/view"]);
  });
});
