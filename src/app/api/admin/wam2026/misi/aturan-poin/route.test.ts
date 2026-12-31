import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_POINT_RULES } from "@/lib/main-wam/poin";

/* Admin WAM 2026 → Misi → Aturan poin: read and keep the points for Momen, gratitude and Jejak karbon. */

vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({ actor: true, migrated: true, saved: [] as unknown[], saveError: null as null | { status: number; message: string } }));
vi.mock("@/lib/server/admin-session", async () => {
  const { ServiceError } = await import("@/lib/server/config");
  return { requireApiAdmin: async () => { if (!state.actor) throw new ServiceError(401, "Sesi berakhir."); return "super"; } };
});
vi.mock("@/lib/server/main-wam/poin", async () => {
  const { ServiceError } = await import("@/lib/server/config");
  return {
    readPointRules: async () => ({ rules: { ...DEFAULT_POINT_RULES }, migrated: state.migrated, interaction: state.migrated }),
    savePointRules: async (input: unknown) => {
      if (state.saveError) throw new ServiceError(state.saveError.status, state.saveError.message);
      state.saved.push(input);
      return { rules: input, migrated: true, interaction: true };
    },
  };
});

const route = await import("./route");
const URL_ = "https://journey.example/api/admin/wam2026/misi/aturan-poin";
const post = (body: unknown, origin = "https://journey.example") => route.POST(new Request(URL_, {
  method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json", Origin: origin },
}));
const good = { momenPoints: 25, momenCooldownMin: 30, gratitudeMin: 5, gratitudeMax: 40, karbonPoints: 15, reactionPoints: 1, commentPoints: 3, interactionDailyMax: 20, instanPoints: 4, instanDailyMax: 12, momenPeoplePoints: 35, momenDoubtPoints: 0, interactionHalfUntil: 60 };

beforeEach(() => { state.actor = true; state.migrated = true; state.saved = []; state.saveError = null; });

describe("GET /api/admin/wam2026/misi/aturan-poin", () => {
  it("answers the rules and whether the migration is in", async () => {
    const response = await route.GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, data: { rules: DEFAULT_POINT_RULES, migrated: true } });
    state.migrated = false;
    expect(await (await route.GET()).json()).toMatchObject({ data: { migrated: false } });
  });

  it("is refused without a session", async () => {
    state.actor = false;
    expect((await route.GET()).status).toBe(401);
  });
});

describe("POST /api/admin/wam2026/misi/aturan-poin", () => {
  it("keeps good rules", async () => {
    const response = await post(good);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, message: "Aturan poin tersimpan.", data: { rules: good, migrated: true } });
    expect(state.saved).toEqual([good]);
  });

  it("is refused without a session or from another site", async () => {
    state.actor = false;
    expect((await post(good)).status).toBe(401);
    state.actor = true;
    expect((await post(good, "https://lain.example")).status).toBe(403);
    expect(state.saved).toEqual([]);
  });

  it("answers 422 with the field when a number is wrong or the minimum passes the maximum", async () => {
    const negative = await post({ ...good, momenPoints: -1 });
    expect(negative.status).toBe(422);
    expect(((await negative.json()) as { fieldErrors: Record<string, string[]> }).fieldErrors).toHaveProperty("momenPoints");
    expect((await post({ ...good, momenCooldownMin: 2000 })).status).toBe(422);
    expect((await post({ ...good, karbonPoints: 1.5 })).status).toBe(422);
    expect((await post({ ...good, commentPoints: 101 })).status).toBe(422);
    const crossed = await post({ ...good, gratitudeMin: 60, gratitudeMax: 50 });
    expect(crossed.status).toBe(422);
    expect(((await crossed.json()) as { fieldErrors: Record<string, string[]> }).fieldErrors.gratitudeMin[0]).toContain("Minimum gratitude");
    expect(state.saved).toEqual([]);
  });

  it("passes on the waiting message before the migration", async () => {
    state.saveError = { status: 503, message: "Aturan poin menunggu pembaruan sistem (migrasi 202612230002)." };
    const response = await post(good);
    expect(response.status).toBe(503);
    expect(((await response.json()) as { message: string }).message).toContain("202612230002");
  });
});
