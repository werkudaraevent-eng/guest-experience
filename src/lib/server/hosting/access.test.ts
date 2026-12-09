import { beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ admin: null as null | { kind: string }, grant: null as null | { apps: string[] }, boom: false }));
vi.mock("server-only", () => ({}));
vi.mock("../admin-actor", () => ({ currentAdmin: async () => { if (state.boom) throw new Error("db"); return state.admin; } }));
vi.mock("../supabase/admin", () => ({
  createPrivilegedClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: state.grant, error: null }) }) }) }) }),
}));

import { isManager } from "./access";

const person = (position: string) => ({ id: "e1", name: "Dita", nickname: "", department: "", position, mustChangePassword: false, roles: [], photo: null });
beforeEach(() => { state.admin = null; state.grant = null; state.boom = false; });

it("lets HR/GA, a 'hosting' grant, and the super admin's session run Hosting, and nobody else", async () => {
  expect(await isManager(person("Business Development"))).toBe(false);
  expect(await isManager(person("General Affair"))).toBe(true);
  state.grant = { apps: ["hosting"] };
  expect(await isManager(person("Business Development"))).toBe(true);
  state.grant = null;
  state.admin = { kind: "super" };
  expect(await isManager(person("Business Development"))).toBe(true);
  // the shared password and a person's grant for another app do not count
  state.admin = { kind: "shared" };
  expect(await isManager(person("Business Development"))).toBe(false);
});

it("says no when the admin session cannot be read", async () => {
  state.boom = true;
  expect(await isManager(person("Business Development"))).toBe(false);
});
