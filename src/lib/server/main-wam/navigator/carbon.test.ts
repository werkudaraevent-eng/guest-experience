import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Navigator WAM → Jejak karbon peserta, through the real storage code (peserta/carbon-answer.ts) over a stand-in
 * pw_settings that behaves like Postgres' ON CONFLICT DO NOTHING: only participants without an entry are listed,
 * an entry is never overwritten (409, the row unchanged), the Navigator is kept as filledBy, and the points go
 * to the participant. Made-up people only.
 */

const db = vi.hoisted(() => ({
  rows: new Map<string, { value: unknown }>(),
  employees: [] as { id: string; position: string | null }[],
  upserts: [] as { row: { key: string; value: Record<string, unknown> }; options: Record<string, unknown> }[],
}));
const award = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("server-only", () => ({}));
vi.mock("../../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from(table: string) {
      const chain = {
        select: () => chain, like: () => chain, order: () => chain, limit: () => chain, eq: () => chain,
        range: async () => ({ data: [...db.rows.keys()].map(key => ({ key })), error: null }),
        upsert(row: { key: string; value: Record<string, unknown> }, options: Record<string, unknown>) {
          db.upserts.push({ row, options });
          return {
            select: async () => {
              if (db.rows.has(row.key) && options.ignoreDuplicates) return { data: [], error: null };
              db.rows.set(row.key, { value: row.value });
              return { data: [{ key: row.key }], error: null };
            },
          };
        },
        then: (resolve: (value: unknown) => unknown) => resolve(table === "employees" ? { data: db.employees, error: null } : { data: [], error: null }),
      };
      return chain;
    },
  }),
}));
vi.mock("../people", () => ({
  mainWamEventPeople: async () => ({ accounts: ["p-1", "p-2", "p-3", "nav-1", "nav-2"], bod: new Set(), panitia: new Set() }),
  mainWamPeople: async () => new Map([
    ["p-1", { id: "p-1", name: "Wulan", department: "Finance", photo: null }],
    ["p-2", { id: "p-2", name: "Bayu", department: "Creative", photo: null }],
    ["p-3", { id: "p-3", name: "Citra", department: "HRGA", photo: "/foto/c.jpg" }],
    ["nav-1", { id: "nav-1", name: "Nara", department: "CoE", photo: null }],
    ["nav-2", { id: "nav-2", name: "Raka", department: "CoE", photo: null }],
  ]),
}));
vi.mock("../panitia/common", () => ({ limitPerPerson: vi.fn(async () => undefined) }));
vi.mock("../poin", () => ({ awardCarbon: award }));

import { asCarbonAnswer } from "@/lib/pra-wam/carbon";
import { carbonAnswerRowKey } from "../peserta/carbon-answer";
import { loadNavigatorCarbon, saveForParticipant } from "./carbon";

const NOW = new Date("2027-01-05T10:00:00+07:00");
const context = (position: string) => ({ viewer: { id: position.startsWith("Intern") ? "nav-1" : "p-1", position }, settings: { event: { endDate: "2027-01-08" } } }) as unknown as Parameters<typeof loadNavigatorCarbon>[0];
const answer = { own: { from: "Rumah", mode: "motor", km: 10, roundTrip: true }, bottles: 1, laptopHours: 0, phoneCharges: 2 };

beforeEach(() => {
  db.rows.clear(); db.upserts = []; award.mockClear();
  db.employees = [{ id: "nav-1", position: "Intern" }, { id: "nav-2", position: "Intern Finance" }, { id: "p-1", position: "Internal Audit" }, { id: "p-2", position: "Staff" }, { id: "p-3", position: null }];
  db.rows.set(carbonAnswerRowKey("p-2"), { value: { own: null, bottles: 3, laptopHours: 4, phoneCharges: 1, answeredAt: "2027-01-04T10:00:00.000Z" } });
});

describe("loadNavigatorCarbon", () => {
  it("lists only participants without an entry, never the Navigators, with the filled count and total", async () => {
    const list = await loadNavigatorCarbon(context("Intern"), NOW);
    expect(list.people.map(person => person.id)).toEqual(["p-3", "p-1"]);
    expect(list).toMatchObject({ filled: 1, total: 3, open: true, storage: "ok" });
  });

  it("is only for a Navigator WAM: 403 for anyone else", async () => {
    await expect(loadNavigatorCarbon(context("Staff"), NOW)).rejects.toMatchObject({ status: 403 });
  });
});

describe("saveForParticipant", () => {
  it("adds the entry with filledBy the Navigator, in one insert that does nothing on conflict, and gives the points to the participant", async () => {
    const saved = await saveForParticipant(context("Intern"), "p-3", answer, NOW);
    expect(saved.answer).toMatchObject({ own: { from: "Rumah", mode: "motor", km: 10, roundTrip: true }, bottles: 1, laptopHours: 0, phoneCharges: 2 });
    expect(db.upserts.at(-1)!.options).toMatchObject({ onConflict: "key", ignoreDuplicates: true });
    const stored = db.rows.get(carbonAnswerRowKey("p-3"))!.value as Record<string, unknown>;
    expect(stored.filledBy).toBe("nav-1");
    // The participant's page reads it as their own answer (filledBy is not part of it).
    expect(asCarbonAnswer(stored)).toEqual(saved.answer);
    expect(award).toHaveBeenCalledTimes(1);
    expect(award).toHaveBeenCalledWith("p-3", saved.answer);
  });

  it("refuses to overwrite an existing entry: 409, the row unchanged, no points", async () => {
    const before = JSON.stringify(db.rows.get(carbonAnswerRowKey("p-2")));
    await expect(saveForParticipant(context("Intern"), "p-2", answer, NOW)).rejects.toMatchObject({ status: 409, message: "Peserta ini sudah mengisi Jejak karbon. Isiannya tidak diubah." });
    expect(JSON.stringify(db.rows.get(carbonAnswerRowKey("p-2")))).toBe(before);
    expect(award).not.toHaveBeenCalled();
  });

  it("a second save for the same person (two Navigators at once) is refused, the first stays", async () => {
    await saveForParticipant(context("Intern"), "p-1", answer, NOW);
    await expect(saveForParticipant(context("Intern"), "p-1", { ...answer, bottles: 3 }, NOW)).rejects.toMatchObject({ status: 409 });
    expect((db.rows.get(carbonAnswerRowKey("p-1"))!.value as { bottles: number }).bottles).toBe(1);
  });

  it("refuses a Navigator as the target, a stranger, a bad answer, a closed form and a non-Navigator", async () => {
    await expect(saveForParticipant(context("Intern"), "nav-2", answer, NOW)).rejects.toMatchObject({ status: 404 });
    await expect(saveForParticipant(context("Intern"), "nobody", answer, NOW)).rejects.toMatchObject({ status: 404 });
    await expect(saveForParticipant(context("Intern"), "p-1", { ...answer, bottles: 99 }, NOW)).rejects.toMatchObject({ status: 400 });
    await expect(saveForParticipant(context("Intern"), "p-1", answer, new Date("2027-01-30T10:00:00+07:00"))).rejects.toMatchObject({ status: 409, message: "Pengisian sudah ditutup." });
    await expect(saveForParticipant(context("Staff"), "p-3", answer, NOW)).rejects.toMatchObject({ status: 403 });
    expect(db.upserts).toEqual([]);
    expect(award).not.toHaveBeenCalled();
  });
});
