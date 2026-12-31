import { beforeEach, expect, it, vi } from "vitest";

/* Akses admin with Booking Ruangan: when a grant is made, and when only the Admin Booking role changes. */
const state = vi.hoisted(() => ({ roles: [] as string[], grant: false, calls: [] as string[] }));
vi.mock("server-only", () => ({}));
vi.mock("./pra-wam/session", () => ({ rolesOf: async () => state.roles }));
vi.mock("./booking/admin", () => ({ setBookingAdmin: async (id: string, on: boolean, viewer: unknown) => { state.calls.push(`booking ${on} ${viewer}`); } }));
vi.mock("./admin-actor", () => ({
  requireActiveAccount: async () => undefined, hasGrant: async () => state.grant,
  saveGrant: async (employeeId: string, input: object) => { state.calls.push("grant"); return { employeeId, ...input }; },
  deleteGrant: async () => { state.calls.push("delete"); },
}));
const { removeAccess, saveAccess } = await import("./admin-access-save");
const none = { apps: [], allEvents: false, eventIds: [] };
const tv = { ...none, apps: ["tv" as const] };

beforeEach(() => { state.roles = []; state.grant = false; state.calls = []; });

it("gives only Booking without an admin grant", async () => {
  expect(await saveAccess("e1", none, true)).toEqual({ grant: null, booking: true });
  expect(state.calls).toEqual(["booking true null"]);
});
it("takes the last Booking access without leaving an empty grant behind", async () => {
  state.roles = ["ga"];
  expect(await saveAccess("e1", none, false)).toEqual({ grant: null, booking: false });
  expect(state.calls).toEqual(["booking false null"]);
});
it("saves the grant and Booking together, and leaves Booking alone when it was not sent", async () => {
  expect(await saveAccess("e1", tv, true)).toMatchObject({ grant: { apps: ["tv"] }, booking: true });
  expect(state.calls).toEqual(["grant", "booking true null"]);
  state.calls = []; state.roles = ["panitia", "ga"];
  expect(await saveAccess("e1", tv)).toMatchObject({ booking: true });
  expect(state.calls).toEqual(["grant"]);
});
it("keeps an empty grant as before: for an event's PIC, and for someone who already has one", async () => {
  await saveAccess("e1", none);
  state.grant = true;
  await saveAccess("e1", none, true);
  expect(state.calls).toEqual(["grant", "grant", "booking true null"]);
});
it("revokes both", async () => {
  await removeAccess("e1");
  state.roles = ["ga"];
  await removeAccess("e1");
  expect(state.calls).toEqual(["delete", "delete", "booking false null"]);
});
