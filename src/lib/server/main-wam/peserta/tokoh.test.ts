import { beforeEach, expect, it, vi } from "vitest";
import type { MainWamContext } from "../gate";

/* Who Kartu tokoh lists and what goes out. Made-up people. */

const state = vi.hoisted(() => ({ form: { id: "f" } as { id: string } | null }));
vi.mock("server-only", () => ({}));
vi.mock("../../pra-wam/questionnaire", () => ({ currentForm: async () => state.form }));
vi.mock("../../pra-wam/invitation-seats", () => ({ mbtiOf: async () => new Map([["a", "INFP"]]) }));
vi.mock("../people", () => ({ mainWamPeople: async () => new Map([
  ["a", { id: "a", name: "Contoh A", fullName: "Contoh A Lengkap", department: "CoE", photo: null, active: true }],
  ["b", { id: "b", name: "Contoh B", fullName: "Contoh B Lengkap", department: "HRGA", photo: "/foto", active: true }],
  ["c", { id: "c", name: "Contoh C", fullName: "Contoh C Lengkap", department: "HRGA", photo: null, active: false }],
]) }));
vi.mock("../read", () => ({ listGroups: async () => ({ data: [{ id: "g", members: [{ employeeId: "a", teamRole: "eksekutor" }, { employeeId: "b", teamRole: "" }] }] }) }));
vi.mock("../../pra-wam/colleagues", () => ({ galleryOf: async () => ({ ready: true, entries: ["b", "a", "c"].map((employeeId, index) => ({ employeeId, name: "x", department: "x", card: {
  serial: index + 1, trial: false, colors: ["#111111", "#222222"], background: { image: null }, stickers: [], reason: "RAHASIA alasan", dna: "RAHASIA dna",
  character: { name: "Garda Depan", class: "Garda Depan", figure: "", image: null, description: "RAHASIA uraian" }, tier: { key: "rare", name: "Rare", color: "#449DFF", sort: 2 },
  figure: { key: "marie-curie", name: "Marie Curie", image: null, legend: false },
} })) }) }));
const { loadTokoh } = await import("./tokoh");
const context = (groupsPublished = true) => ({ viewer: { id: "a" }, settings: { groupsPublished } }) as unknown as MainWamContext;
beforeEach(() => { state.form = { id: "f" }; });

it("lists active people in card order with MBTI and team role, and only the front of the card", async () => {
  const all = await loadTokoh(context());
  expect(all.map(entry => [entry.name, entry.me, entry.mbti, entry.role])).toEqual([["Contoh B", false, null, null], ["Contoh A", true, "INFP", "Eksekutor"]]);
  expect(all[1].card).toMatchObject({ name: "Marie Curie", kind: "Garda Depan", tier: "Rare" });
  expect(JSON.stringify(all)).not.toMatch(/RAHASIA|Lengkap/);
});
it("no team role before the kelompok are published, and an empty list without a questionnaire", async () => {
  expect((await loadTokoh(context(false))).every(entry => entry.role === null)).toBe(true);
  state.form = null;
  expect(await loadTokoh(context())).toEqual([]);
});
