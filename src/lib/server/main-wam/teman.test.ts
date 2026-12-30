import { beforeEach, describe, expect, it, vi } from "vitest";
import { PUBLISHED_ANSWER_KEYS } from "@/lib/main-wam/teman";
import type { MainWamViewer } from "@/lib/main-wam/types";

/* Who listTeman returns (everyone, my kelompok, my room) and that it asks only for the published questions. Made-up people. */

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const calls = vi.hoisted(() => ({ starters: [] as { ids: string[]; limit: number; keys: string[] }[] }));
vi.mock("server-only", () => ({}));
vi.mock("./people", () => ({
  mainWamPeople: async () => new Map([
    ...Array.from({ length: 70 }, (_, n) => ({ id: id(n), name: `Contoh ${n}`, fullName: `Contoh ${n}`, department: "CoE", photo: null, active: n !== 5 })),
    { id: "putri", name: "Orang Demo", fullName: "Orang Demo", department: "Demo", photo: null, active: true },
  ].map(person => [person.id, person])),
}));
vi.mock("./read", () => ({ listGroups: async () => ({ data: [{ id: "g1", members: [{ employeeId: id(0) }, { employeeId: id(1), teamRole: "eksekutor" }] }, { id: "g2", members: [{ employeeId: id(9) }] }] }) }));
const shown = vi.hoisted(() => ({ groups: true }));
vi.mock("./settings", () => ({ readMainWamSettings: async () => ({ groupsPublished: shown.groups }) }));
vi.mock("./viewer", () => ({ viewerRoom: async () => ({ people: [{ id: id(0) }, { id: id(7) }] }) }));
vi.mock("../pra-wam/questionnaire", () => ({ currentForm: async () => ({ id: "f" }) }));
vi.mock("../pra-wam/invitation-seats", () => ({ mbtiOf: async () => new Map([[id(1), "INFP"]]) }));
vi.mock("../pra-wam/colleagues", () => ({
  galleryOf: async () => ({ ready: true, entries: [{ employeeId: id(1), name: "Contoh 1", department: "CoE", card: {
    serial: 1, trial: false, colors: ["#111111", "#222222"], background: { image: null }, stickers: [], reason: "RAHASIA alasan",
    character: { name: "Ahli Siasat", class: "Ahli Siasat", figure: "", image: null }, tier: { key: "rare", name: "Rare", color: "#449DFF", sort: 2 },
    figure: { key: "marie-curie", name: "Marie Curie", image: null, legend: false },
  } }] }),
  startersOf: async (_form: unknown, ids: string[], _names: unknown, limit: number, keys: string[]) => { calls.starters.push({ ids, limit, keys }); return new Map(ids.map(one => [one, [{ label: "Suka", lines: ["Musik"] }]])); },
}));
const { listTeman } = await import("./teman");
const viewer = (group: string | null) => ({ id: id(0), group: group ? { id: group } : null }) as unknown as MainWamViewer;

beforeEach(() => { calls.starters = []; });

describe("listTeman", () => {
  it("everyone active and real, in reads of at most 60 people, asking only the published questions", async () => {
    const all = await listTeman(viewer("g1"), "semua");
    expect(all).toHaveLength(69);
    expect(all.some(row => row.name === "Orang Demo" || row.name === "Contoh 5")).toBe(false);
    expect(all.find(row => row.name === "Contoh 1")).toEqual({ name: "Contoh 1", fullName: "Contoh 1", department: "CoE", me: false, mbti: "INFP", role: "Eksekutor", tokoh: { name: "Marie Curie", kind: "Ahli Siasat", tier: "Rare", about: expect.stringContaining("Marie") }, answers: [{ label: "Suka", lines: ["Musik"] }] });
    expect(all.find(row => row.name === "Contoh 2")?.tokoh).toBeNull();
    expect(JSON.stringify(all)).not.toContain("RAHASIA");
    expect(all.filter(row => row.me).map(row => row.name)).toEqual(["Contoh 0"]);
    expect(calls.starters.map(call => call.ids.length)).toEqual([60, 9]);
    for (const call of calls.starters) expect(call.keys).toEqual([...PUBLISHED_ANSWER_KEYS]);
  });
  it("no team role before the kelompok are published", async () => {
    shown.groups = false;
    expect((await listTeman(viewer("g1"), "semua")).every(row => row.role === null)).toBe(true);
    shown.groups = true;
  });
  it("my kelompok and my room only hold those people; no kelompok is nobody", async () => {
    expect((await listTeman(viewer("g1"), "kelompokku")).map(row => row.name)).toEqual(["Contoh 0", "Contoh 1"]);
    expect((await listTeman(viewer("g1"), "sekamar")).map(row => row.name)).toEqual(["Contoh 0", "Contoh 7"]);
    expect(await listTeman(viewer(null), "kelompokku")).toEqual([]);
  });
});
