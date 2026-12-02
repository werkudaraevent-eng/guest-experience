import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/lib/server/config";

/*
 * GET momen/daftar-id (Fotoku: "Pilih semua", "Unduh semua", keputusan 46): behind the same gate as the other Momen reads, only the person's own
 * photos (the viewer comes from the session, never from the request), a cursor that is not the Fotoku one is a 422.
 */

let gate: "ok" | 401 | 404 = "ok";
const context = { viewer: { id: "11111111-1111-4111-8111-111111111111", roles: [], group: null } };
vi.mock("@/lib/server/main-wam/gate", () => ({
  requireMainWamApi: async () => { if (gate !== "ok") throw new ServiceError(gate, "Tidak bisa."); return context; },
}));
const asked: { viewer: string; cursor: unknown }[] = [];
vi.mock("@/lib/server/main-wam/momen/ids", () => ({ listOwnIds: async (ctx: typeof context, input: { cursor: unknown }) => { asked.push({ viewer: ctx.viewer.id, cursor: input.cursor }); return { items: [], next: null, total: 0, migrated: true }; } }));

const { GET } = await import("./route");
const get = (query = "") => GET(new Request(`http://localhost:3100/api/wam/acara/momen/daftar-id${query}`));
beforeEach(() => { gate = "ok"; asked.length = 0; });

describe("GET /api/wam/acara/momen/daftar-id", () => {
  it("is refused without a session (401) or when Main WAM is not on for the person (404), before anything is read", async () => {
    for (const status of [401, 404] as const) { gate = status; expect((await get()).status).toBe(status); }
    expect(asked).toHaveLength(0);
  });

  it("answers the first page without a cursor, for the signed-in person only", async () => {
    const answer = await get("?owner=22222222-2222-4222-8222-222222222222");
    expect(answer.status).toBe(200);
    expect(asked).toEqual([{ viewer: "11111111-1111-4111-8111-111111111111", cursor: null }]);
  });

  it("takes the Fotoku cursor for the next page", async () => {
    await get("?sebelum=s~2027-01-05T03%3A00%3A05.123456%2B00%3A00~00000000-0000-4000-8b00-000000000002");
    expect(asked[0].cursor).toEqual({ at: "2027-01-05T03:00:05.123456+00:00", id: "00000000-0000-4000-8b00-000000000002" });
  });

  it("422 for a cursor that is not a Fotoku one (the stack's, Ditandai's, an injection, nonsense)", async () => {
    for (const bad of ["b~2027-01-05T03:00:05Z~00000000-0000-4000-8b00-000000000002", "t~2027-01-05T03:00:05Z~00000000-0000-4000-8b00-000000000002", "s~2027-01-05T03:00:05Z,id.gt.0~x", "s~", "zzz"]) {
      expect((await get(`?sebelum=${encodeURIComponent(bad)}`)).status, bad).toBe(422);
    }
    expect(asked).toHaveLength(0);
  });
});
