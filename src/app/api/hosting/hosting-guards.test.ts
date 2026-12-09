import { beforeEach, expect, it, vi } from "vitest";

/*
 * Every Hosting route: no session 401, a foreign origin 403, a wrong body 422 with the field named,
 * and the change handed to the server module as the signed-in person (never as someone the body names).
 * The database is out of the picture: the module that talks to it is replaced.
 */
const state = vi.hoisted(() => ({ member: null as null | { id: string; name: string; position: string; photo: null }, manager: false, refuse: false, calls: [] as unknown[][] }));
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
  discardUnusedPhotos: async (...args: unknown[]) => { state.calls.push(["discard", ...args]); return 2; },
  assertCanChange: async (...args: unknown[]) => { state.calls.push(["can-change", ...args]); if (state.refuse) throw new (await import("@/lib/server/config")).ServiceError(403, "Hanya pembuat kunjungan dan tim HR/GA yang bisa mengubahnya."); },
  saveOptions: async (...args: unknown[]) => { state.calls.push(["settings", ...args]); return { gaGroup: "", relations: [], venues: [] }; },
}));
vi.mock("@/lib/server/hosting/photos", async () => ({
  VISIT_PHOTO_MAX_BYTES: 4 * 1024 * 1024,
  storeVisitPhoto: async (...args: unknown[]) => { state.calls.push(["photo", ...args]); return { src: "/api/tv/foto-tamu/a/b.webp", width: 1800, height: 1200, soft: false }; },
  visitPhotoImage: async (visit: string, name: string) => (name === "ada.webp" ? { bytes: new Uint8Array([1, 2, 3]), type: "image/webp" } : (state.calls.push(["image", visit, name]), null)),
}));
vi.mock("@/lib/server/http", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/server/http")>()), enforceRateLimit: async () => {} }));

const SITE = "https://journey.test";
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-000000000001";
const dita = { id: "e1", name: "Dita Contoh", position: "BD", photo: null };
const send = (path: string, method: string, body?: unknown, origin = SITE) => new Request(`${SITE}${path}`, { method, headers: { origin, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (response: Response) => await response.json() as { ok: boolean; message: string; fieldErrors?: Record<string, string[]> };
const visit = { title: "Kunjungan A", date: "2026-12-10", time: "10:00", mode: "orang", minisite: "panduan", guests: [{ name: "Andi", phone: "0812 0000 0001" }] };

beforeEach(() => { state.member = dita; state.manager = false; state.refuse = false; state.calls = []; });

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

const upload = (id: string, body: BodyInit | null, origin = SITE) => new Request(`${SITE}/api/hosting/visits/${id}/foto`, { method: "POST", headers: { origin }, body });
const photoForm = (bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])) => { const form = new FormData(); form.append("file", new File([bytes], "foto.jpg", { type: "image/jpeg" })); return form; };

it("takes a TV photo for a visit only from someone signed in who may change it, and keeps it for that visit", async () => {
  const { POST } = await import("./visits/[id]/foto/route");
  const call = (id: string, body: BodyInit | null, origin?: string) => POST(upload(id, body, origin), { params: Promise.resolve({ id }) });
  state.member = null;
  expect((await call(ID, photoForm())).status).toBe(401);
  state.member = dita;
  expect((await call(ID, photoForm(), "https://evil.test")).status).toBe(403);
  expect((await call("v1", photoForm())).status).toBe(422);
  const none = await call(ID, new FormData());
  expect(none.status).toBe(422);
  expect((await json(none)).fieldErrors?.file).toBeTruthy();
  expect(state.calls.some(entry => entry[0] === "photo")).toBe(false);
  state.calls = [];
  state.refuse = true;
  expect((await call(ID, photoForm())).status).toBe(403);
  expect(state.calls.some(entry => entry[0] === "photo")).toBe(false);
  state.refuse = false; state.calls = [];
  const done = await call(ID, photoForm());
  expect(done.status).toBe(200);
  expect((await json(done) as unknown as { data: { src: string } }).data.src).toBe("/api/tv/foto-tamu/a/b.webp");
  expect(state.calls.map(entry => entry[0])).toEqual(["can-change", "photo"]);
  expect(state.calls[1][1]).toBe(ID);
});

it("refuses a photo that is too large before reading it", async () => {
  const { POST } = await import("./visits/[id]/foto/route");
  const big = new Request(`${SITE}/api/hosting/visits/${ID}/foto`, { method: "POST", headers: { origin: SITE, "content-length": String(6 * 1024 * 1024) }, body: photoForm() });
  expect((await POST(big, { params: Promise.resolve({ id: ID }) })).status).toBe(413);
});

it("shows a stored TV photo to any TV by its own address, and answers 404 for any other", async () => {
  const { GET } = await import("../tv/foto-tamu/[visit]/[name]/route");
  const call = (visit: string, name: string) => GET(new Request(`${SITE}/api/tv/foto-tamu/${visit}/${name}`), { params: Promise.resolve({ visit, name }) });
  state.member = null; // the TV has no session
  const found = await call(ID, "ada.webp");
  expect(found.status).toBe(200);
  expect(found.headers.get("content-type")).toBe("image/webp");
  expect(found.headers.get("cache-control")).toContain("immutable");
  expect([...new Uint8Array(await found.arrayBuffer())]).toEqual([1, 2, 3]);
  expect((await call(ID, "lain.webp")).status).toBe(404);
});

it("removes photos a person did not keep, only for someone who may change the visit, and says which", async () => {
  const { DELETE } = await import("./visits/[id]/foto/route");
  const call = (id: string, body: unknown, origin = SITE) => DELETE(new Request(`${SITE}/api/hosting/visits/${id}/foto`, { method: "DELETE", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
  const srcs = [`/api/tv/foto-tamu/${ID}/11111111-1111-4111-8111-111111111111.webp`];
  state.member = null;
  expect((await call(ID, { srcs })).status).toBe(401);
  state.member = dita;
  expect((await call(ID, { srcs }, "https://evil.test")).status).toBe(403);
  expect((await call("v1", { srcs })).status).toBe(422);
  expect((await call(ID, { srcs: [] })).status).toBe(422);
  expect((await call(ID, { srcs: Array.from({ length: 13 }, () => "/a") })).status).toBe(422);
  const done = await call(ID, { srcs });
  expect(done.status).toBe(200);
  expect((await json(done) as unknown as { data: { removed: number } }).data.removed).toBe(2);
  expect(state.calls.at(-1)).toEqual(["discard", expect.objectContaining({ id: "e1" }), ID, srcs]);
});
