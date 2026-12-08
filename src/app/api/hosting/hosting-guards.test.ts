import { beforeEach, expect, it, vi } from "vitest";

/*
 * Every Hosting route: no session 401, a foreign origin 403, a wrong body 422 with the field named,
 * and the change handed to the server module as the signed-in person (never as someone the body names).
 * The database is out of the picture: the module that talks to it is replaced.
 */
const state = vi.hoisted(() => ({ member: null as null | { id: string; name: string; position: string; photo: null }, manager: false, calls: [] as unknown[][] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/pra-wam/session", async () => {
  const { ServiceError } = await import("@/lib/server/config");
  return { requireApiMember: async () => { if (!state.member) throw new ServiceError(401, "Sesi berakhir. Masuk kembali sebelum melanjutkan."); return state.member; } };
});
vi.mock("@/lib/server/hosting/access", () => ({ viewerOf: async (member: { id: string; name: string }) => ({ id: member.id, name: member.name, manager: state.manager }) }));
vi.mock("@/lib/server/hosting/visits", () => ({
  listVisits: async (...args: unknown[]) => { state.calls.push(["list", ...args]); return []; },
  getOptions: async () => ({ gaGroup: "", relations: [], venues: [] }),
  createVisit: async (...args: unknown[]) => { state.calls.push(["create", ...args]); return { id: "v1" }; },
  patchVisit: async (...args: unknown[]) => { state.calls.push(["patch", ...args]); return { id: "v1" }; },
  visitForBeo: async (...args: unknown[]) => { state.calls.push(["beo", ...args]); return (await import("@/lib/hosting/visit")).sampleVisits()[0]; },
  saveOptions: async (...args: unknown[]) => { state.calls.push(["settings", ...args]); return { gaGroup: "", relations: [], venues: [] }; },
}));
vi.mock("@/lib/server/hosting/invitation", () => ({
  readInvitation: async (...args: unknown[]) => { state.calls.push(["read-invitation", ...args]); return { guest: "Andi", title: "Kunjungan A" }; },
  answerInvitation: async (...args: unknown[]) => { state.calls.push(["answer-invitation", ...args]); return { guest: "Andi", title: "Kunjungan A" }; },
}));
vi.mock("@/lib/server/http", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/server/http")>()), enforceRateLimit: async () => {} }));

const SITE = "https://journey.test";
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-000000000001";
const dita = { id: "e1", name: "Dita Contoh", position: "BD", photo: null };
const send = (path: string, method: string, body?: unknown, origin = SITE) => new Request(`${SITE}${path}`, { method, headers: { origin, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (response: Response) => await response.json() as { ok: boolean; message: string; fieldErrors?: Record<string, string[]> };
const visit = { title: "Kunjungan A", date: "2026-12-10", time: "10:00", mode: "orang", minisite: "panduan", guests: [{ name: "Andi", phone: "0812 0000 0001" }] };

beforeEach(() => { state.member = dita; state.manager = false; state.calls = []; });

it("answers the state only to someone signed in", async () => {
  const { GET } = await import("./state/route");
  state.member = null;
  expect((await GET()).status).toBe(401);
  state.member = dita;
  const response = await GET();
  expect(response.status).toBe(200);
  expect((await json(response) as unknown as { data: { me: { manager: boolean } } }).data.me.manager).toBe(false);
});

it("makes a visit for the signed-in person, checks the origin, and names the wrong field", async () => {
  const { POST } = await import("./visits/route");
  state.member = null;
  expect((await POST(send("/api/hosting/visits", "POST", visit))).status).toBe(401);
  state.member = dita;
  expect((await POST(send("/api/hosting/visits", "POST", visit, "https://evil.test"))).status).toBe(403);
  const bad = await POST(send("/api/hosting/visits", "POST", { ...visit, guests: [] }));
  expect(bad.status).toBe(422);
  expect((await json(bad)).fieldErrors?.guests).toBeTruthy();
  expect(state.calls).toEqual([]);
  expect((await POST(send("/api/hosting/visits", "POST", { ...visit, owner: "Someone Else" }))).status).toBe(200);
  expect(state.calls[0][1]).toMatchObject({ id: "e1" }); // the owner is the session, whatever the body says
});

it("changes a visit by kind, and refuses an id that is not one", async () => {
  const { PATCH } = await import("./visits/[id]/route");
  const call = (id: string, body: unknown, origin?: string) => PATCH(send(`/api/hosting/visits/${id}`, "PATCH", body, origin), { params: Promise.resolve({ id }) });
  state.member = null;
  expect((await call(ID, { kind: "ga" })).status).toBe(401);
  state.member = dita;
  expect((await call(ID, { kind: "ga" }, "https://evil.test")).status).toBe(403);
  expect((await call("v1", { kind: "ga" })).status).toBe(422);
  expect((await call(ID, { kind: "hapus-semua" })).status).toBe(422);
  expect((await call(ID, { kind: "ga" })).status).toBe(200);
  expect(state.calls[0].slice(0, 3)).toEqual(["patch", expect.objectContaining({ id: "e1" }), ID]);
});

it("takes the settings from HR/GA only, by the server's own rule", async () => {
  const { PUT } = await import("./settings/route");
  const body = { gaGroup: "", relations: ["Klien"], venues: ["Limasan"] };
  state.member = null;
  expect((await PUT(send("/api/hosting/settings", "PUT", body))).status).toBe(401);
  state.member = dita;
  expect((await PUT(send("/api/hosting/settings", "PUT", { ...body, gaGroup: "https://evil.example" }))).status).toBe(422);
  expect((await PUT(send("/api/hosting/settings", "PUT", body))).status).toBe(200);
  expect(state.calls[0][1]).toMatchObject({ manager: false }); // saveOptions itself refuses a non-manager
});

it("lets a guest read and answer by token alone, but only with a real token and from this site", async () => {
  const { GET, POST } = await import("./tamu/[token]/route");
  const TOKEN = "a".repeat(32);
  const call = (token: string, body?: unknown, origin?: string) => body === undefined
    ? GET(send(`/api/hosting/tamu/${token}`, "GET"), { params: Promise.resolve({ token }) })
    : POST(send(`/api/hosting/tamu/${token}`, "POST", body, origin), { params: Promise.resolve({ token }) });
  state.member = null; // no session at all: the token is the key
  expect((await call(TOKEN)).status).toBe(200);
  expect((await call("kunjungan-a")).status).toBe(422);
  expect((await call(TOKEN, { kind: "open" }, "https://evil.test")).status).toBe(403);
  expect((await call(TOKEN, { kind: "rsvp", answer: "mungkin" })).status).toBe(422);
  expect((await call(TOKEN, { kind: "state", state: "hadir" })).status).toBe(422); // a guest can never mark themselves arrived
  expect((await call(TOKEN, { kind: "rsvp", answer: "ya" })).status).toBe(200);
  expect(state.calls.at(-1)).toEqual(["answer-invitation", TOKEN, { kind: "rsvp", answer: "ya" }]);
});

it("serves a visit's BEO as a PDF to someone signed in, for that visit and as the session's person", async () => {
  const { GET } = await import("./visits/[id]/beo/route");
  const call = (id: string) => GET(send(`/api/hosting/visits/${id}/beo`, "GET"), { params: Promise.resolve({ id }) });
  state.member = null;
  expect((await call(ID)).status).toBe(401);
  state.member = dita;
  expect((await call("v1")).status).toBe(422);
  const response = await call(ID);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/pdf");
  expect(response.headers.get("content-disposition")).toContain("beo-kunjungan-pt-maju-bersama.pdf");
  expect(new TextDecoder().decode((await response.arrayBuffer()).slice(0, 5))).toBe("%PDF-");
  expect(state.calls.at(-1)?.slice(0, 3)).toEqual(["beo", expect.objectContaining({ id: "e1" }), ID]);
});
