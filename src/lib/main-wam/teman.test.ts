import { describe, expect, it } from "vitest";
import { isPublishedAnswer, PUBLISHED_ANSWER_KEYS, TEMAN_DETAIL_MAX, temanResult, type Teman } from "./teman";

/* The published list (owner's decision) and what the tool `teman` answers. Made-up people only. */

const person = (index: number, extra: Partial<Teman> = {}): Teman => ({
  name: `Contoh ${index}`, fullName: `Contoh ${index} Lengkap`, department: index % 2 ? "Sales" : "CoE", me: false, mbti: "ISFJ", role: index === 3 ? "Eksekutor" : null,
  tokoh: { name: index === 1 ? "Marie Curie" : "Ada Lovelace", kind: index === 1 ? "Garda Depan" : "Ahli Siasat", tier: index === 2 ? "Legendary" : "Rare", about: "Tokoh contoh." },
  answers: [{ label: "Makanan dan camilan favorit", lines: [index === 1 ? "Martabak" : "Bakso"] }], ...extra,
});

describe("what colleagues may know", () => {
  it("is exactly the nine questions; health, room, contact and secret ones never", () => {
    expect([...PUBLISHED_ANSWER_KEYS].sort()).toEqual(["17", "18", "20", "21", "21b", "22", "37", "E7", "q2p09mu"].sort());
    for (const closed of ["3", "4", "5", "5b", "7", "8", "9", "10", "11", "12", "13", "14", "14b", "14c", "14d", "16", "19", "23", "24", "27", "32", "33", "36"]) expect(isPublishedAnswer(closed), closed).toBe(false);
  });
});

describe("temanResult", () => {
  const many = Array.from({ length: TEMAN_DETAIL_MAX + 1 }, (_, index) => person(index));
  it("leaves the answers out for a long list, unless a word is searched", () => {
    const all = temanResult(many, {});
    expect(all.jumlah).toBe(many.length);
    expect(all.teman.every(row => row.jawaban === undefined)).toBe(true);
    expect(all).toHaveProperty("catatan");
    expect(temanResult(many, { kata: "bakso" }).teman.every(row => row.jawaban?.length === 1)).toBe(true);
    expect(temanResult(many, { kata: "martabak" }).jumlah).toBe(1);
  });
  it("tells each one's tokoh, finds people by its name, type or level, and says who it was only in a short list", () => {
    const all = temanResult(many, {}).teman;
    expect(all[1].tokoh).toEqual({ nama: "Marie Curie", tipe: "Garda Depan", tingkat: "Rare", tentang: undefined });
    for (const word of ["marie curie", "garda depan"]) expect(temanResult(many, { tokoh: word }).teman.map(row => row.nama), word).toEqual(["Contoh 1"]);
    expect(temanResult(many, { tokoh: "legendary" }).teman).toMatchObject([{ nama: "Contoh 2", tokoh: { tentang: "Tokoh contoh." } }]);
    expect(temanResult([person(1, { tokoh: null })], {}).teman[0].tokoh).toBeNull();
    expect(temanResult([person(1, { tokoh: null })], { tokoh: "marie" }).jumlah).toBe(0);
  });
  it("matches a name by the start of its words, and combines the filters", () => {
    expect(temanResult([person(1, { name: "Ani", fullName: "Ani Contoh" }), person(2, { name: "Rani", fullName: "Rani Contoh" })], { nama: "ani" }).teman.map(row => row.nama)).toEqual(["Ani"]);
    expect(temanResult(many, { peran: "eksekutor" }).teman).toMatchObject([{ nama: "Contoh 3", peranTim: "Eksekutor" }]);
    expect(temanResult(many, { departemen: "sales", mbti: "INTJ" }).jumlah).toBe(0);
  });
});
