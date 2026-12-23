import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * /api/wam/acara/navigator/karbon: only a Navigator WAM (403 for anyone else, before anything is read or saved),
 * GET the list, POST {employeeId, answer} with the site's own Origin, a 409 passed on as is. Made-up people only.
 */

const state = vi.hoisted(() => ({ position: "Intern" as string, load: vi.fn(), save: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/main-wam/gate", () => ({
  requireModuleApi: async () => ({ viewer: { id: "nav-1", position: state.position }, settings: { event: { endDate: "2027-01-08" } } }),
}));
vi.mock("@/lib/server/main-wam/navigator/carbon", async () => {
  const { ServiceError } = await import("@/lib/server/config");
  const { isNavigator } = await import("@/lib/main-wam/navigator");
  return {
    // The same rule as the real requireNavigator (its own module is covered in navigator/carbon.test.ts).
    requireNavigator: (context: { viewer: { position: string } }) => { if (!isNavigator(context.viewer)) throw new ServiceError(403, "Halaman ini khusus Navigator WAM."); return context; },
    loadNavigatorCarbon: state.load,
    saveForParticipant: state.save,
  };
});

import { GET, POST } from "./route";

const ORIGIN = "https://journey.test";
const URL_ = `${ORIGIN}/api/wam/acara/navigator/karbon`;
const post = (body: unknown, origin = ORIGIN) => POST(new Request(URL_, { method: "POST", headers: { "content-type": "application/json", origin }, body: JSON.stringify(body) }));
const answer = { own: null, bottles: 0, laptopHours: 0, phoneCharges: 1 };

beforeEach(() => {
  state.position = "Intern";
  state.load.mockReset().mockResolvedValue({ people: [], filled: 3, total: 3, open: true, storage: "ok" });
  state.save.mockReset().mockImplementation(async (_context: unknown, employeeId: string) => ({ employeeId, answer: { ...answer, answeredAt: "x" } }));
});

describe("navigator/karbon route", () => {
  it("is 403 for someone who is not a Navigator WAM, for GET and POST, and nothing is read or saved", async () => {
    state.position = "Staff";
    expect((await GET()).status).toBe(403);
    expect((await post({ employeeId: "p-1", answer })).status).toBe(403);
    expect(state.load).not.toHaveBeenCalled();
    expect(state.save).not.toHaveBeenCalled();
  });

  it("GET gives a Navigator the list", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(((await response.json()) as { data: unknown }).data).toMatchObject({ filled: 3, total: 3 });
  });

  it("POST saves for the participant named, with the answer as sent", async () => {
    const response = await post({ employeeId: "p-1", answer });
    expect(response.status).toBe(200);
    expect(state.save).toHaveBeenCalledWith(expect.anything(), "p-1", answer, expect.any(Date));
  });

  it("POST refuses another site's Origin and a body without a participant", async () => {
    expect((await post({ employeeId: "p-1", answer }, "https://elsewhere.test")).status).toBe(403);
    expect((await post({ answer })).status).toBe(422);
    expect(state.save).not.toHaveBeenCalled();
  });

  it("passes on a 409 when the participant already has an entry", async () => {
    const { ServiceError } = await import("@/lib/server/config");
    state.save.mockRejectedValue(new ServiceError(409, "Peserta ini sudah mengisi Jejak karbon. Isiannya tidak diubah."));
    const response = await post({ employeeId: "p-2", answer });
    expect(response.status).toBe(409);
    expect(((await response.json()) as { message: string }).message).toBe("Peserta ini sudah mengisi Jejak karbon. Isiannya tidak diubah.");
  });
});
