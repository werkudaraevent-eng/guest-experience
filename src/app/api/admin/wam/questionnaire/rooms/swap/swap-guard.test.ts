import { beforeEach, expect, it, vi } from "vitest";

/* Tukar, like every Kamar route, needs the admin session and Data HR open. */
const state = vi.hoisted(() => ({ admin: true, open: false, calls: [] as unknown[][] }));

vi.mock("@/lib/server/admin-session", async () => {
  const { ServiceError } = await import("@/lib/server/config");
  return { requireApiAdmin: async () => { if (!state.admin) throw new ServiceError(401, "Masuk sebagai admin dulu."); return "admin"; } };
});
vi.mock("@/lib/server/pra-wam/hr-lock", async () => {
  const { ServiceError } = await import("@/lib/server/config");
  return { requireHrUnlocked: async () => { if (!state.open) throw new ServiceError(403, "Data HR terkunci."); return { formId: "f1", expiresAt: "", actor: { id: "hr", name: "HR" } }; } };
});
vi.mock("@/lib/server/pra-wam/stay", () => ({ swapPeople: async (...args: unknown[]) => { state.calls.push(args.slice(1)); } }));

const A = "22222222-2222-4222-8222-222222222222";
const B = "33333333-3333-4333-8333-333333333333";
const send = (body: unknown) => new Request("https://journey.test/api/admin/wam/questionnaire/rooms/swap", {
  method: "PUT", headers: { origin: "https://journey.test", "content-type": "application/json" }, body: JSON.stringify(body),
});

beforeEach(() => { Object.assign(state, { admin: true, open: false, calls: [] }); });

it("refuses without the admin session or Data HR open", async () => {
  const { PUT } = await import("./route");
  expect((await PUT(send({ employeeId: A, otherId: B }))).status).toBe(403);
  state.admin = false;
  expect((await PUT(send({ employeeId: A, otherId: B }))).status).toBe(401);
  expect(state.calls).toEqual([]);
});

it("swaps the two people with Data HR open, and checks the ids", async () => {
  state.open = true;
  const { PUT } = await import("./route");
  expect((await PUT(send({ employeeId: A, otherId: "bukan-id" }))).status).toBe(422);
  const response = await PUT(send({ employeeId: A, otherId: B }));
  expect(response.status).toBe(200);
  expect(state.calls).toEqual([[A, B]]);
});
