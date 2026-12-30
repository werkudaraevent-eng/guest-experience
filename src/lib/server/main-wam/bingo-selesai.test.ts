import { beforeEach, describe, expect, it, vi } from "vitest";

/* A finished board: who hears it, and that an approval given twice does not ring twice. Made-up kelompok and people only. */
const state = vi.hoisted(() => ({ notes: [] as { title: string; body: string; link?: string; to: { people: string[] } }[], told: [] as { id: string }[] }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: () => { throw new Error("outside a request"); } }));
vi.mock("./notes", () => ({ trySendMainWamNote: async (note: (typeof state.notes)[number]) => { state.notes.push(note); return 1; } }));
vi.mock("./people", () => ({ mainWamEventPeople: async () => ({ accounts: [], bod: new Set(["bod-1"]), panitia: new Set(["panitia-1"]) }) }));
vi.mock("../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: (table: string) => {
      const data: Record<string, unknown> = {
        mw_groups: { number: 1, name: "OPUS" }, mw_group_members: [{ employee_id: "a" }, { employee_id: "b" }], pw_announcements: state.told,
        employees: [{ id: "intern-1", position: "Intern Finance" }, { id: "bod-1", position: "Intern" }, { id: "audit", position: "Internal Audit" }],
      };
      const chain: Record<string, unknown> = { then: (resolve: (value: unknown) => void) => resolve({ data: data[table], error: null }) };
      for (const name of ["select", "eq", "gte", "ilike", "limit", "maybeSingle"]) chain[name] = () => chain;
      return chain;
    },
  }),
}));
const { noteBingoFinished } = await import("./bingo-selesai");

beforeEach(() => { state.notes = []; state.told = []; });

describe("a kelompok that finished BNS", () => {
  it("is told to the panitia and the Navigator WAM, and to its own members", async () => {
    await noteBingoFinished("g1", 9);
    expect(state.notes.map(note => [note.title, note.to.people])).toEqual([["Kelompok 1 OPUS selesai di BNS", ["panitia-1", "intern-1"]], ["Misi BNS kalian selesai", ["a", "b"]]]);
    expect(state.notes[0].link).toMatch(/kelola\/game\/bingo\/hasil\?kelompok=1$/);
    expect(state.notes[1].link).toMatch(/game\/night-bingo$/);
  });

  it("is told once", async () => {
    state.told = [{ id: "n1" }];
    await noteBingoFinished("g1", 9);
    expect(state.notes).toEqual([]);
  });
});
