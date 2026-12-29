import { beforeEach, describe, expect, it, vi } from "vitest";

/* Admin WAM 2026 → Misi → Jeda Instan: the real save over what else module_config holds. */

vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({ actor: true, config: {} as Record<string, unknown>, written: [] as unknown[] }));
vi.mock("@/lib/server/admin-session", async () => {
  const { ServiceError } = await import("@/lib/server/config");
  return { requireApiAdmin: async () => { if (!state.actor) throw new ServiceError(401, "Sesi berakhir."); return "super"; } };
});
vi.mock("@/lib/server/main-wam/settings", () => ({ mainWamSettingsState: async () => ({ moduleConfig: state.config }), writeSettingsColumns: async (values: unknown) => { state.written.push(values); } }));

const route = await import("./route");
const post = (body: unknown, origin = "https://journey.example") => route.POST(new Request("https://journey.example/api/admin/wam2026/misi/jeda-instan", {
  method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json", Origin: origin },
}));
beforeEach(() => { state.actor = true; state.config = { demo: false, nomorKamar: true, instanJeda: 3 }; state.written = []; });

describe("POST /api/admin/wam2026/misi/jeda-instan", () => {
  it("keeps the minutes beside the other settings; none (the default) takes the number out", async () => {
    expect(await (await post({ minutes: 10 })).json()).toMatchObject({ ok: true, data: { minutes: 10 } });
    await post({ minutes: 5 });
    await post({ minutes: 0 });
    expect(state.written).toEqual([
      { module_config: { demo: false, nomorKamar: true, instanJeda: 10 } },
      { module_config: { demo: false, nomorKamar: true, instanJeda: 5 } },
      { module_config: { demo: false, nomorKamar: true } },
    ]);
  });

  it("refuses a wrong number, no session, and another site", async () => {
    for (const minutes of [-1, 241, 2.5, "10"]) expect((await post({ minutes })).status).toBe(422);
    expect((await post({ minutes: 10 }, "https://lain.example")).status).toBe(403);
    state.actor = false;
    expect((await post({ minutes: 10 })).status).toBe(401);
    expect(state.written).toEqual([]);
  });
});
