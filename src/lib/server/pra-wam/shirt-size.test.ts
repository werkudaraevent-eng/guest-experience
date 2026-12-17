import { beforeEach, describe, expect, it, vi } from "vitest";

/* Ukuran kaos on the server: the window decides whether a size can be saved (made-up database). */
const fake = vi.hoisted(() => ({
  window: null as unknown,
  windowError: null as null | { code: string; message: string },
  saved: [] as { employee_id: string; size: string }[],
  settingWrites: [] as { key: string; value: unknown }[],
}));
vi.mock("../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: (table: string) => table === "pw_settings"
      ? {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: fake.window === null ? null : { value: fake.window }, error: fake.windowError }) }) }),
        upsert: async (row: { key: string; value: unknown }) => { fake.settingWrites.push({ key: row.key, value: row.value }); return { error: null }; },
      }
      : {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: fake.saved.at(-1) ?? null, error: null }) }) }),
        upsert: async (row: { employee_id: string; size: string }) => { fake.saved.push(row); return { error: null }; },
      },
  }),
}));
vi.mock("./appraisal", () => ({ listPeople: async () => [] }));

const { myShirt, readShirtWindow, saveShirtSize, saveShirtWindow } = await import("./shirt-size");
const member = { id: "person-1" };
const open = { enabled: true, opensAt: "2026-12-18T02:00:00.000Z", closesAt: "2026-12-20T10:00:00.000Z" };
const during = new Date("2026-12-19T03:00:00Z");

beforeEach(() => {
  fake.window = null;
  fake.windowError = null;
  fake.saved = [];
  fake.settingWrites = [];
});

describe("Ukuran kaos (server)", () => {
  it("is closed when nothing is set, so nobody can save yet", async () => {
    expect(await readShirtWindow()).toEqual({ enabled: false, opensAt: null, closesAt: null });
    await expect(saveShirtSize(member, "L", during)).rejects.toThrow(/tidak dibuka/);
    expect(fake.saved).toEqual([]);
  });

  it("saves while the window is open, and replaces the choice", async () => {
    fake.window = open;
    await saveShirtSize(member, "L", during);
    await saveShirtSize(member, "XL", during);
    expect(fake.saved).toEqual([{ employee_id: "person-1", size: "L", updated_at: expect.any(String) }, { employee_id: "person-1", size: "XL", updated_at: expect.any(String) }].map(row => expect.objectContaining(row)));
  });

  it("refuses to save before the start, after the end, and once switched off", async () => {
    fake.window = open;
    await expect(saveShirtSize(member, "L", new Date("2026-12-17T00:00:00Z"))).rejects.toThrow(/tidak dibuka/);
    await expect(saveShirtSize(member, "L", new Date("2026-12-21T00:00:00Z"))).rejects.toThrow(/tidak dibuka/);
    fake.window = { ...open, enabled: false };
    await expect(saveShirtSize(member, "L", during)).rejects.toThrow(/tidak dibuka/);
    expect(fake.saved).toEqual([]);
  });

  it("reads a stored value that does not fit as closed", async () => {
    fake.window = { enabled: "ya" };
    expect(await readShirtWindow()).toEqual({ enabled: false, opensAt: null, closesAt: null });
  });

  it("is closed, not broken, when pw_settings is missing", async () => {
    fake.windowError = { code: "42P01", message: "relation pw_settings does not exist" };
    expect(await readShirtWindow()).toEqual({ enabled: false, opensAt: null, closesAt: null });
  });

  it("keeps the window under its own plain key", async () => {
    await saveShirtWindow(open);
    expect(fake.settingWrites).toEqual([{ key: "kaos_jendela", value: open }]);
  });

  it("tells a person their size and the window's state together", async () => {
    fake.window = open;
    await saveShirtSize(member, "M", during);
    expect(await myShirt("person-1", during)).toEqual({ migrated: true, size: "M", state: "buka" });
    expect(await myShirt("person-1", new Date("2026-12-21T00:00:00Z"))).toMatchObject({ size: "M", state: "tutup" });
  });
});
