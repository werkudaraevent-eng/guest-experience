import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/lib/server/config";

/*
 * Admin WAM 2026 → Kelompok's APIs (KONTRAK 49): each asks for the admin session first, refuses a change that does not come
 * from this site, validates, and only then works. A move names people and kelompok by id, a koordinator is a person or nobody,
 * and the server's refusal comes back in its own words.
 */

let session: "ok" | 401 | 403 = "ok";
const calls: string[] = [];
vi.mock("@/lib/server/admin-session", () => ({
  requireApiAdmin: async () => { if (session !== "ok") throw new ServiceError(session, session === 401 ? "Sesi berakhir." : "Akun Anda belum diberi akses ke bagian ini."); return "super"; },
  currentAdmin: async () => ({ name: "Admin Contoh" }),
}));
vi.mock("@/lib/server/main-wam/admin/groups", () => ({
  adminGroups: async () => { calls.push("list"); return { data: [], migrated: true }; },
  createGroup: async () => { calls.push("create"); return { groups: [], id: "x" }; },
  importGroups: async () => { calls.push("import"); return { groups: [], saved: 1 }; },
  updateGroup: async (id: string, input: { name: string }) => {
    calls.push(`update:${id}:${input.name}`);
    if (input.name !== "NEON") throw new ServiceError(409, "Nama kelompok tetap dan tidak bisa diganti.");
    return { groups: [] };
  },
  deleteGroup: async () => { calls.push("delete"); return { groups: [] }; },
  moveGroupMembers: async (input: { moves: unknown[] }) => {
    calls.push(`move:${input.moves.length}`);
    if (input.moves.length === 3) throw new ServiceError(404, "Kelompok tujuan tidak ditemukan. Muat ulang halaman.");
    return { groups: [], moved: input.moves.length, lostCoordinators: 0 };
  },
  setGroupCoordinator: async (id: string, employeeId: string | null) => { calls.push(`koordinator:${id}:${employeeId}`); return { groups: [] }; },
  setGroupIdentity: async (id: string, input: { tagline: string }) => {
    calls.push(`identitas:${id}:${input.tagline}`);
    if (input.tagline === "tunggu") throw new ServiceError(503, "Belum bisa disimpan: identitas tim dan peran menunggu migrasi 202612230002.");
    return { groups: [] };
  },
  setMemberRole: async (id: string, input: { employeeId: string; role: string }) => { calls.push(`peran:${id}:${input.employeeId}:${input.role}`); return { groups: [] }; },
}));

const list = await import("./route");
const one = await import("./[id]/route");
const move = await import("./pindah/route");
const lead = await import("./[id]/koordinator/route");

const ORIGIN = "https://wam.example";
const send = (method: string, body?: unknown, origin: string | null = ORIGIN) => new Request(`${ORIGIN}/api/admin/wam2026/kelompok`, {
  method, headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(origin ? { origin } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});
const GROUP = "00000000-0000-4000-8702-000000000004";
const PERSON = "00000000-0000-4000-8701-000000000001";
const OTHER = "00000000-0000-4000-8701-000000000002";
const id = { params: Promise.resolve({ id: GROUP }) };
const bad = { params: Promise.resolve({ id: "bukan-id" }) };
const oneMove = { employeeId: PERSON, toGroupId: GROUP };

beforeEach(() => { session = "ok"; calls.length = 0; });

describe("the admin APIs of kelompok", () => {
  it("answer nothing without the admin session", async () => {
    session = 401;
    expect((await list.GET()).status).toBe(401);
    expect((await move.POST(send("POST", { moves: [oneMove] }))).status).toBe(401);
    expect((await lead.PUT(send("PUT", { employeeId: PERSON }), id)).status).toBe(401);
    expect((await one.PUT(send("PUT", { number: 4, name: "Arjuno" }), id)).status).toBe(401);
    session = 403;
    expect((await list.GET()).status).toBe(403);
    expect((await move.POST(send("POST", { moves: [oneMove] }))).status).toBe(403);
    expect(calls).toEqual([]);
  });

  it("list the kelompok", async () => {
    const response = await list.GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, data: { groups: [], migrated: true } });
  });

  it("refuse a change from another site before reading it", async () => {
    expect((await move.POST(send("POST", { moves: [oneMove] }, "https://evil.example"))).status).toBe(403);
    expect((await lead.PUT(send("PUT", { employeeId: PERSON }, "https://evil.example"), id)).status).toBe(403);
    expect(calls).toEqual([]);
  });

  it("validate a move: someone to move, ids, once each, at most 100", async () => {
    expect((await move.POST(send("POST", { moves: [] }))).status).toBe(422);
    expect((await move.POST(send("POST", { moves: [{ employeeId: "x", toGroupId: GROUP }] }))).status).toBe(422);
    expect((await move.POST(send("POST", { moves: [{ employeeId: PERSON }] }))).status).toBe(422);
    const twice = await move.POST(send("POST", { moves: [oneMove, { employeeId: PERSON, toGroupId: "00000000-0000-4000-8702-000000000005" }] }));
    expect(twice.status).toBe(422);
    expect(JSON.stringify(await twice.json())).toContain("Ada orang yang dipindahkan dua kali.");
    const many = Array.from({ length: 101 }, (_, index) => ({ employeeId: `00000000-0000-4000-8701-${String(index + 1).padStart(12, "0")}`, toGroupId: GROUP }));
    expect((await move.POST(send("POST", { moves: many }))).status).toBe(422);
    expect(calls).toEqual([]);
  });

  it("move one person, and two as a swap", async () => {
    expect((await move.POST(send("POST", { moves: [oneMove] }))).status).toBe(200);
    const swap = await move.POST(send("POST", { moves: [oneMove, { employeeId: OTHER, toGroupId: "00000000-0000-4000-8702-000000000005" }] }));
    expect(swap.status).toBe(200);
    expect(await swap.json()).toMatchObject({ ok: true, data: { moved: 2 } });
    expect(calls).toEqual(["move:1", "move:2"]);
  });

  it("hand back the refusal of a kelompok that is gone in its exact words", async () => {
    const three = [oneMove, { employeeId: OTHER, toGroupId: GROUP }, { employeeId: "00000000-0000-4000-8701-000000000003", toGroupId: GROUP }];
    const response = await move.POST(send("POST", { moves: three }));
    expect(response.status).toBe(404);
    expect(JSON.stringify(await response.json())).toContain("Kelompok tujuan tidak ditemukan. Muat ulang halaman.");
  });

  it("set a koordinator, or clear it with null, and refuse anything else", async () => {
    expect((await lead.PUT(send("PUT", { employeeId: PERSON }), id)).status).toBe(200);
    expect((await lead.PUT(send("PUT", { employeeId: null }), id)).status).toBe(200);
    expect((await lead.PUT(send("PUT", { employeeId: "x" }), id)).status).toBe(422);
    expect((await lead.PUT(send("PUT", {}), id)).status).toBe(422);
    expect((await lead.PUT(send("PUT", { employeeId: PERSON }), bad)).status).toBe(404);
    expect(calls).toEqual([`koordinator:${GROUP}:${PERSON}`, `koordinator:${GROUP}:null`]);
  });

  it("refuse a rename through the PUT in the server's words (names are fixed), and keep a PUT with the same name", async () => {
    expect((await one.PUT(send("PUT", { number: 4, name: "NEON" }), id)).status).toBe(200);
    const renamed = await one.PUT(send("PUT", { number: 4, name: "Arjuno" }), id);
    expect(renamed.status).toBe(409);
    expect(JSON.stringify(await renamed.json())).toContain("Nama kelompok tetap dan tidak bisa diganti.");
    expect((await one.PUT(send("PUT", { number: 4, name: "x".repeat(41) }), id)).status).toBe(422);
    expect((await one.PUT(send("PUT", { number: 4, name: "" }), id)).status).toBe(422);
  });

  it("PATCH saves the team's identity or one member's role, never the name, and says when it waits for the migration", async () => {
    session = 401;
    expect((await one.PATCH(send("PATCH", { tagline: "a", specialization: "", motto: "" }), id)).status).toBe(401);
    session = "ok";
    expect((await one.PATCH(send("PATCH", { tagline: "a", specialization: "", motto: "" }, "https://evil.example"), id)).status).toBe(403);
    expect((await one.PATCH(send("PATCH", { name: "Lain" }), id)).status).toBe(422);
    expect((await one.PATCH(send("PATCH", { tagline: "a", specialization: "", motto: "", name: "Lain" }), id)).status).toBe(422);
    expect((await one.PATCH(send("PATCH", { tagline: "x".repeat(81), specialization: "", motto: "" }), id)).status).toBe(422);
    expect((await one.PATCH(send("PATCH", { employeeId: PERSON, role: "Kapten" }), id)).status).toBe(422);
    expect((await one.PATCH(send("PATCH", { tagline: "a", specialization: "" }), bad)).status).toBe(404);
    expect(calls).toEqual([]);
    const saved = await one.PATCH(send("PATCH", { tagline: "Tim Penjelajah", specialization: "Kerja cepat", motto: "Jalan bareng." }), id);
    expect(saved.status).toBe(200);
    expect((await saved.json()).message).toBe("Identitas tim tersimpan.");
    expect((await one.PATCH(send("PATCH", { employeeId: PERSON, role: "Eksekutor" }), id)).status).toBe(200);
    expect((await (await one.PATCH(send("PATCH", { employeeId: OTHER, role: "" }), id)).json()).message).toBe("Peran dikosongkan.");
    const waiting = await one.PATCH(send("PATCH", { tagline: "tunggu", specialization: "", motto: "" }), id);
    expect(waiting.status).toBe(503);
    expect((await waiting.json()).message ?? "").toContain("202612230002");
    expect(calls).toEqual([`identitas:${GROUP}:Tim Penjelajah`, `peran:${GROUP}:${PERSON}:Eksekutor`, `peran:${GROUP}:${OTHER}:`, `identitas:${GROUP}:tunggu`]);
  });
});
