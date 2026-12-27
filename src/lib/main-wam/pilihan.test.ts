import { describe, expect, it } from "vitest";
import {
  answerProblem, choiceAnswerSchema, choiceClosed, choiceEditSchema, choiceInputSchema, choiceManagePatchSchema, closesAtProblem, optionView, resultLine, stockBalance,
  type ChoiceOptionView,
} from "./pilihan";

/* Pilihan peserta's shared rules (21c): what the panitia may send, what a person may answer, and the numbers both sides show. */

const A = "00000000-0000-4000-a000-0000000000a1";
const B = "00000000-0000-4000-a000-0000000000a2";
const NOW = new Date("2027-01-05T03:00:00Z");
const opt = (label: string, stock: number | null = null) => ({ label, detail: "", stock });

describe("choiceInputSchema", () => {
  it("takes pick-one with defaults, and forces one pick", () => {
    const parsed = choiceInputSchema.parse({ mode: "satu", maxPicks: 3, closesAt: "2027-01-05T11:00:00+07:00", options: [{ label: " Ayam " }, { label: "Sapi" }] });
    expect(parsed.maxPicks).toBe(1);
    expect(parsed.options).toEqual([opt("Ayam"), opt("Sapi")]);
  });

  it("refuses fewer than 2 options, more than 12, and the same label twice", () => {
    const base = { mode: "satu", closesAt: "2027-01-05T11:00:00Z" };
    expect(choiceInputSchema.safeParse({ ...base, options: [opt("Ayam")] }).success).toBe(false);
    expect(choiceInputSchema.safeParse({ ...base, options: Array.from({ length: 13 }, (_, i) => opt(`P${i}`)) }).success).toBe(false);
    const twice = choiceInputSchema.safeParse({ ...base, options: [opt("Ayam"), opt("ayam")] });
    expect(twice.success).toBe(false);
    expect(twice.error?.issues[0]).toMatchObject({ path: ["options", 1, "label"], message: "Nama pilihan sudah ada." });
  });

  it("asks pick-a-few for 2 up to the number of options, and keeps stocks within 1..999", () => {
    const base = { mode: "beberapa", closesAt: "2027-01-05T11:00:00Z", options: [opt("Yoga", 10), opt("Lari", 12), opt("Renang")] };
    expect(choiceInputSchema.parse({ ...base, maxPicks: 2 }).maxPicks).toBe(2);
    expect(choiceInputSchema.safeParse({ ...base, maxPicks: 1 }).success).toBe(false);
    expect(choiceInputSchema.safeParse({ ...base, maxPicks: 4 }).success).toBe(false);
    expect(choiceInputSchema.safeParse({ ...base, maxPicks: 2, options: [opt("Yoga", 0), opt("Lari")] }).success).toBe(false);
    expect(choiceInputSchema.safeParse({ ...base, maxPicks: 2, options: [opt("Yoga", 1000), opt("Lari")] }).success).toBe(false);
  });
});

describe("the answer's schema and the panitia's patch", () => {
  it("takes ids once each, and needs at least one", () => {
    expect(choiceAnswerSchema.parse({ optionIds: [A, A, B] }).optionIds).toEqual([A, B]);
    expect(choiceAnswerSchema.safeParse({ optionIds: [] }).success).toBe(false);
    expect(choiceAnswerSchema.safeParse({ optionIds: ["x"] }).success).toBe(false);
    expect(choiceManagePatchSchema.safeParse({ action: "tutup" }).success).toBe(true);
    expect(choiceManagePatchSchema.safeParse({ action: "buka" }).success).toBe(false);
    expect(choiceManagePatchSchema.parse({ action: "aktif" })).toEqual({ action: "aktif", notify: false });
  });

  it("Atur kuota takes a total or none, new options without an id, and no name twice", () => {
    const edit = { total: 58, closesAt: "2027-01-06T18:00:00+07:00", options: [{ id: A, label: "Zumba", detail: "", stock: 12 }, { label: "Renang", detail: "", stock: null }] };
    expect(choiceEditSchema.parse(edit).options[1].id).toBeNull();
    expect(choiceEditSchema.safeParse({ ...edit, total: null }).success).toBe(true);
    expect(choiceEditSchema.safeParse({ ...edit, total: 0 }).success).toBe(false);
    expect(choiceEditSchema.safeParse({ ...edit, options: edit.options.slice(0, 1) }).success).toBe(false);
    expect(choiceEditSchema.safeParse({ ...edit, options: [edit.options[0], { label: "zumba", detail: "", stock: 1 }] }).success).toBe(false);
  });
});

describe("the pure rules", () => {
  it("closed by the panitia or by its time", () => {
    expect(choiceClosed({ closesAt: "2027-01-05T04:00:00Z" }, NOW)).toBe(false);
    expect(choiceClosed({ closesAt: "2027-01-05T03:00:00Z" }, NOW)).toBe(true);
    expect(choiceClosed({ closesAt: "2027-01-05T04:00:00Z", closedAt: "2027-01-05T02:00:00Z" }, NOW)).toBe(true);
  });

  it("an option's places: full for others, my own pick keeps its place", () => {
    const yoga = { id: A, label: "Yoga", detail: "", stock: 2 };
    expect(optionView(yoga, ["p2", "p3"], "p1")).toMatchObject({ taken: 2, left: 0, full: true, mine: false });
    expect(optionView(yoga, ["p1", "p3"], "p1")).toMatchObject({ taken: 2, left: 0, full: false, mine: true });
    expect(optionView({ ...yoga, stock: null }, ["p2"], null)).toMatchObject({ taken: 1, left: null, full: false, mine: false });
  });

  it("says why an answer is refused before sending it", () => {
    const options: ChoiceOptionView[] = [
      { id: A, label: "Yoga", detail: "", stock: 2, taken: 2, left: 0, full: true, mine: false },
      { id: B, label: "Lari", detail: "", stock: null, taken: 0, left: null, full: false, mine: false },
    ];
    const one = { mode: "satu" as const, maxPicks: 1, closed: false, options };
    expect(answerProblem(one, [B])).toBeNull();
    expect(answerProblem(one, [])).toBe("Pilih dulu.");
    expect(answerProblem(one, [A, B])).toBe("Pilih satu saja.");
    expect(answerProblem(one, [A])).toBe("Yoga sudah penuh. Pilih yang lain.");
    expect(answerProblem(one, ["lain"])).toBe("Pilihan tidak dikenali. Muat ulang halaman.");
    expect(answerProblem({ ...one, closed: true }, [B])).toBe("Pilihan sudah ditutup.");
    expect(answerProblem({ ...one, allTaken: true }, [B])).toBe("Semua tempat sudah penuh. Kabari panitia.");
    expect(answerProblem({ ...one, mode: "beberapa", maxPicks: 1 }, [A, B])).toBe("Pilih paling banyak 1.");
  });

  it("closes after now and within 7 days", () => {
    expect(closesAtProblem("2027-01-05T11:00:00Z", NOW)).toBeNull();
    expect(closesAtProblem("2027-01-05T02:00:00Z", NOW)).toBe("Pilih jam setelah sekarang.");
    expect(closesAtProblem("2027-01-13T03:00:00Z", NOW)).toBe("Paling lama 7 hari dari sekarang.");
    expect(closesAtProblem("2027-01-13T03:00:00Z", NOW, 14)).toBeNull();
    expect(closesAtProblem("besok", NOW)).toBe("Jam tidak dikenali.");
  });

  it("one line of numbers for the list", () => {
    const options = [
      { id: A, label: "Yoga", detail: "", stock: 2, taken: 2, left: 0, full: true, mine: false as const, people: [] },
      { id: B, label: "Lari", detail: "", stock: null, taken: 1, left: null, full: false, mine: false as const, people: [] },
    ];
    expect(resultLine({ options, reached: 5, answered: 3, forAll: false, waiting: [] })).toBe("Yoga 2/2 penuh  ·  Lari 1  ·  belum memilih 2");
    // For every peserta the ones who wait are counted by name: a penguji who tried it is not one of the five.
    expect(resultLine({ options, reached: 5, answered: 3, forAll: true, waiting: ["a", "b", "c"].map(id => ({ id, name: id, department: "" })) })).toMatch(/belum memilih 3$/);
  });

  it("how the places add up to the total", () => {
    expect(stockBalance(58, [{ stock: 50 }, { stock: 4 }])).toEqual({ given: 54, left: 4 });
    expect(stockBalance(58, [{ stock: 50 }, { stock: 12 }])).toEqual({ given: 62, left: -4 });
    expect(stockBalance(58, [{ stock: 50 }, { stock: null }]).left).toBeNull();
    expect(stockBalance(null, [{ stock: 50 }]).left).toBeNull();
  });
});
