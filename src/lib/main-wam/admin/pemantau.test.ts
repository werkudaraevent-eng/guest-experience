import { describe, expect, it } from "vitest";
import { FREE_MAX, FREE_POINTS } from "../foto-bebas";
import { applyDecision, decisionsFor, decisionSchema, filterContent, freeEach, inGroup, judgementSchema, judgementsFor, onceEach, parsePhotoKey, partsOf, sortPeople, type ContentFilter, type ContentRow, type PersonRow } from "./pemantau";

const person = (id: string, name: string, extra: Partial<PersonRow> = {}): PersonRow => ({ id, name, department: "", groupId: null, group: null, total: 0, parts: partsOf(undefined), content: 0, lastAt: null, ...extra });
const names = (rows: PersonRow[]) => rows.map(row => row.id).join("");

describe("Pemantau, the tables", () => {
  const rows = [person("a", "Contoh B", { total: 10, group: "NEON" }), person("b", "Contoh A", { total: 10 }), person("c", "Contoh C", { total: 30, group: "HAIKU", lastAt: "2027-01-05T01:00:00Z" })];
  it("sorts by points with ties by name, and keeps people without a kelompok last both ways", () => {
    expect(names(sortPeople(rows, "total", "turun"))).toBe("cba");
    expect(names(sortPeople(rows, "total", "naik"))).toBe("bac");
    expect(names(sortPeople(rows, "kelompok", "naik"))).toBe("cab");
    expect(names(sortPeople(rows, "kelompok", "turun"))).toBe("acb");
    expect(names(sortPeople(rows, "terakhir", "turun"))).toBe("cba");
  });

  it("filters content by kind, status, kelompok and every word of the search", () => {
    const row = (key: string, extra: Partial<ContentRow>): ContentRow => ({ key, kind: "timeline", personId: "a", person: "Contoh Satu", groupId: "g1", group: "OPUS", title: "", text: "Hari pertama", at: "", state: "tampil", photo: true, points: 0, ...extra });
    const all = [row("1", {}), row("2", { kind: "komentar" }), row("3", { state: "menunggu" }), row("4", { groupId: null })];
    const keys = (filter: object) => filterContent(all, { kind: "semua", state: "semua", group: "semua", query: "", ...filter }).map(item => item.key).join("");
    expect(keys({})).toBe("1234");
    expect(keys({ kind: "komentar" })).toBe("2");
    expect(keys({ state: "menunggu" })).toBe("3");
    expect(keys({ group: "tanpa" })).toBe("4");
    expect(keys({ query: "satu PERTAMA" })).toBe("1234");
    expect(keys({ query: "satu kedua" })).toBe("");
    expect(inGroup("g2", "g1")).toBe(false);
  });
});

describe("Pemantau, what a post is", () => {
  const row = (key: string, extra: Partial<ContentRow>): ContentRow => ({ key, kind: "timeline", personId: "a", person: "Contoh", groupId: null, group: null, title: "", text: "", at: "", state: "tampil", photo: true, points: 0, ...extra });
  const check = { verdict: "ragu" as const, spam: 1, ai: 70, reason: "", at: null };
  it("filters by the verdict that counts, and only Timeline posts can be unjudged", () => {
    const all = [row("1", { check }), row("2", { check: { ...check, decision: { as: "spam", by: null, at: "" } } }), row("3", {}), row("4", { kind: "komentar" }), row("5", { kind: "instan" })];
    const keys = (quality: ContentFilter["quality"]) => filterContent(all, { kind: "semua", state: "semua", group: "semua", query: "", quality }).map(item => item.key).join("");
    expect([keys("semua"), keys("ragu"), keys("spam"), keys("belum")]).toEqual(["12345", "1", "2", "3"]);
  });
  it("offers what would change something, and nothing for what is hidden or no post", () => {
    expect(judgementsFor(row("1", { check }))).toEqual(["wajar", "spam", "ai"]);
    expect(judgementsFor(row("1", {}))).toEqual(["spam", "ai"]);
    expect(judgementsFor(row("1", { check: { ...check, verdict: "ai" } }))).toEqual(["wajar", "spam"]);
    expect(judgementsFor(row("1", { check: { ...check, verdict: "berkualitas" } }))).toEqual(["spam", "ai"]);
    expect(judgementsFor(row("1", { state: "disembunyikan", check }))).toEqual([]);
    expect(judgementsFor(row("1", { kind: "komentar" }))).toEqual([]);
  });
  it("reads only a post's key", () => {
    expect(judgementSchema.safeParse({ key: "foto:00000000-0000-4000-8000-000000000001", as: "wajar" }).success).toBe(true);
    expect(judgementSchema.safeParse({ key: "misi:00000000-0000-4000-8000-000000000001", as: "wajar" }).success).toBe(false);
    expect(judgementSchema.safeParse({ key: "foto:00000000-0000-4000-8000-000000000001", as: "ragu" }).success).toBe(false);
  });
});

describe("Pemantau, points for a kelompok", () => {
  it("counts a square once per kelompok, for the best approved one", () => {
    const item = (key: string, group: string, points: number, sah = true) => ({ key, group, of: "c1", points, sah, at: key });
    expect([...onceEach([item("1", "g1", 50), item("2", "g1", 80), item("3", "g1", 80), item("4", "g2", 50), item("5", "g3", 90, false)])]).toEqual([["2", 80], ["4", 50]]);
  });

  it("counts a ride outside the list once, and stops at the most per place", () => {
    const shots = Array.from({ length: FREE_MAX + 2 }, (_, index) => ({ key: `k${index}`, group: "g1", venue: "bns", ride: `r${index}`, sah: true, at: String(index).padStart(3, "0") }));
    const counted = freeEach([...shots, { ...shots[0], key: "again", at: "0001" }]);
    expect(counted.size).toBe(FREE_MAX);
    expect(counted.get("k0")).toBe(FREE_POINTS);
    expect(counted.has("again")).toBe(false);
  });

  it("reads only the keys it knows", () => {
    expect(parsePhotoKey("foto:00000000-0000-4000-8000-000000000001")).toEqual({ source: "foto", id: "00000000-0000-4000-8000-000000000001" });
    for (const bad of ["vote:00000000-0000-4000-8000-000000000001", "foto:1", ""]) expect(parsePhotoKey(bad)).toBeNull();
  });
});

describe("Pemantau, hiding", () => {
  it("hides what is shown, shows what is hidden, deletes both, and leaves proofs and deleted comments alone", () => {
    expect(decisionsFor({ kind: "timeline", state: "tampil" })).toEqual(["sembunyikan", "hapus"]);
    expect(decisionsFor({ kind: "instan", state: "menunggu" })).toEqual(["sembunyikan", "hapus"]);
    expect(decisionsFor({ kind: "komentar", state: "disembunyikan" })).toEqual(["tampilkan", "hapus"]);
    for (const row of [{ kind: "komentar", state: "dihapus" }, { kind: "bns", state: "tampil" }, { kind: "misi", state: "tampil" }, { kind: "jatim", state: "menunggu" }] as const) expect(decisionsFor(row)).toEqual([]);
  });
  it("takes a deleted post out with its comments, and keeps a deleted comment as a record", () => {
    const row = (key: string, on?: string) => ({ key, state: "tampil", ...(on ? { on } : {}) }) as ContentRow;
    const all = [row("foto:1"), row("foto:2"), row("komentar:1", "foto:1"), row("komentar:2", "foto:2")];
    expect(applyDecision(all, { key: "foto:1", action: "hapus" }).map(item => item.key)).toEqual(["foto:2", "komentar:2"]);
    expect(applyDecision(all, { key: "komentar:1", action: "hapus" }).map(item => item.state)).toEqual(["tampil", "tampil", "dihapus", "tampil"]);
  });
  it("takes only the key of a post or comment", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const ok = (key: string) => decisionSchema.safeParse({ key, action: "sembunyikan", from: "tampil" }).success;
    expect([ok(`foto:${id}`), ok(`komentar:${id}`), ok(`bns:${id}`), ok("foto:1")]).toEqual([true, true, false, false]);
  });
});
