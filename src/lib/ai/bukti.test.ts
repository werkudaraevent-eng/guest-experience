import { describe, expect, it } from "vitest";
import { compareProof, needsSecondLook, numberOf, proofInstructions, proofScore, readingFromAnswer } from "./bukti";
import type { ProofContext } from "@/components/wellbeing/read-proof";

const context: ProofContext = {
  today: "2026-12-09", backdateDays: null, programStart: "2026-05-22",
  sports: [{ code: "sport.running", name: "Lari" }, { code: "sport.walking", name: "Jalan kaki" }, { code: "sport.other", name: "Olahraga lain" }],
  daily: [{ code: "physical.steps", name: "Langkah harian", mode: "steps" }, { code: "emotional.sharing_session", name: "Sharing Session", mode: "fixed" }],
};
const field = (nilai: unknown, yakin = "tinggi", kutipan = "") => ({ nilai, yakin, kutipan });
const answer = (patch: Record<string, unknown> = {}) => JSON.stringify({
  kegiatan: field("sport.running", "tinggi", "Outdoor Run"), tanggal: field("2026-11-20", "tinggi", "20 Nov"), jam: field("06.15", "sedang", "06.15"),
  langkah: field(null, "rendah"), kalori: field("1.234", "tinggi", "1.234 KKAL"), durasi_menit: field(66, "tinggi", "1:05:30"), judul: "Morning Run", ...patch,
});

describe("the prompt", () => {
  it("lists the activities the answer may name, and today's date, but not fixed-point daily ones", () => {
    const text = proofInstructions(context);
    expect(text).toContain("sport.running = Lari");
    expect(text).toContain("physical.steps = Langkah harian (dari jumlah langkah)");
    expect(text).not.toContain("sharing_session");
    expect(text).toContain("Hari ini 2026-12-09");
  });
});

describe("numberOf", () => {
  it("reads Indonesian and English numbers, with or without a unit", () => {
    expect(numberOf(412)).toBe(412);
    expect(numberOf("8.214")).toBe(8214);
    expect(numberOf("8,214")).toBe(8214);
    expect(numberOf("1.234,5")).toBe(1234.5);
    expect(numberOf("5,2 km")).toBe(5.2);
    expect(numberOf("412 kkal")).toBe(412);
    expect(numberOf("abc")).toBeNull();
    expect(numberOf(null)).toBeNull();
  });
});

describe("readingFromAnswer", () => {
  it("turns the JSON (even inside ``` or a sentence) into a reading with how sure and what was quoted", () => {
    const reading = readingFromAnswer("Berikut hasilnya:\n```json\n" + answer() + "\n```", context)!;
    expect(reading).toMatchObject({ kind: "sport", code: "sport.running", date: "2026-11-20", time: "06:15", steps: null, kcal: 1234, minutes: 66, title: "Morning Run", dropped: [] });
    expect(reading.sure).toMatchObject({ code: "tinggi", time: "sedang", kcal: "tinggi" });
    expect(reading.quotes.kcal).toBe("1.234 KKAL");
  });
  it("drops what the rules refuse: an activity not in the list, a future or too early date, numbers out of range", () => {
    const reading = readingFromAnswer(answer({
      kegiatan: field("sport.curling"), tanggal: field("2026-12-25"), kalori: field(99999), durasi_menit: field(3000), jam: field("25:00"),
    }), context)!;
    expect(reading).toMatchObject({ code: null, date: null, kcal: null, minutes: null, time: null });
    expect(reading.dropped.sort()).toEqual(["code", "date", "kcal", "minutes", "time"]);
    expect(readingFromAnswer(answer({ tanggal: field("2026-04-01") }), context)!.date).toBeNull();
    expect(readingFromAnswer(answer({ kegiatan: field("emotional.sharing_session") }), context)!.code).toBeNull();
  });
  it("is null when the answer is not the JSON asked for", () => {
    expect(readingFromAnswer("Maaf, saya tidak bisa membaca foto ini.", context)).toBeNull();
    expect(readingFromAnswer("{ rusak", context)).toBeNull();
  });
  it("reads a steps screen as daily steps", () => {
    const reading = readingFromAnswer(answer({ kegiatan: field("physical.steps"), langkah: field(8214), kalori: field(null), durasi_menit: field(null) }), context)!;
    expect(reading).toMatchObject({ kind: "daily", code: "physical.steps", steps: 8214, kcal: null });
  });
});

describe("needsSecondLook", () => {
  it("asks for a second look on no JSON, a dropped value, or a doubtful one", () => {
    expect(needsSecondLook(null)).toBe(true);
    expect(needsSecondLook(readingFromAnswer(answer(), context))).toBe(false);
    expect(needsSecondLook(readingFromAnswer(answer({ kalori: field(400, "rendah") }), context))).toBe(true);
    expect(needsSecondLook(readingFromAnswer(answer({ tanggal: field("2030-01-01") }), context))).toBe(true);
  });
});

describe("compareProof and proofScore", () => {
  const truth = { code: "sport.running", date: "2026-11-20", time: null, steps: null, kcal: 1240, minutes: 65 };
  it("judges only what was recorded, with small margins for numbers", () => {
    expect(compareProof({ code: "sport.running", date: "2026-11-20", time: "06:15", steps: 5000, kcal: 1234, minutes: 66 }, truth))
      .toEqual({ code: "cocok", date: "cocok", kcal: "cocok", minutes: "cocok" });
    expect(compareProof({ code: "sport.walking", date: null, time: null, steps: null, kcal: 1100, minutes: 70 }, truth))
      .toEqual({ code: "beda", date: "kosong", kcal: "beda", minutes: "beda" });
    expect(compareProof({ code: "physical.steps", date: "2026-11-20", time: null, steps: 8250, kcal: null, minutes: null }, { ...truth, code: "physical.steps", kcal: null, minutes: null, steps: 8214 }).steps).toBe("cocok");
  });
  it("counts per field", () => {
    const score = proofScore([{ code: "cocok", kcal: "beda" }, { code: "cocok", kcal: "cocok" }, { code: "kosong" }]);
    expect(score.code).toEqual({ checked: 3, matched: 2 });
    expect(score.kcal).toEqual({ checked: 2, matched: 1 });
    expect(score.steps).toEqual({ checked: 0, matched: 0 });
  });
});
