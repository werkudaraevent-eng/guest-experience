import { describe, expect, it } from "vitest";
import { FREE_MAX, freeBlock, freeClosed, freePhotoStartSchema, freePoints, freeWindow, isFreePhotoKeyOf, rideKey } from "./foto-bebas";

const sent = (...names: string[]) => names.map(name => ({ rideKey: rideKey(name), status: "ditinjau" as const }));

describe("wahana di luar daftar", () => {
  it("knows one ride by its letters, however it is typed", () => {
    expect(new Set(["Kora-Kora", "kora kora", " KORA  KORA "].map(rideKey)).size).toBe(1);
  });

  it("gives 50 points a ride, counts a ride once and stops at five", () => {
    expect([freePoints([]), freePoints(["a", "a", "b"]), freePoints(["a", "b", "c", "d", "e", "f"])]).toEqual([0, 100, 250]);
  });

  it("refuses a ride of the app's list, one already sent, and the sixth; a rejected one frees its place", () => {
    expect(freeBlock("mega mix", ["Megamix"], [])).toContain("daftar aplikasi");
    expect(freeBlock("Kora Kora", [], sent("kora-kora"))).toContain("sudah mengirim");
    expect(freeBlock("Kora Kora", [], [{ rideKey: "korakora", status: "ditolak" }])).toBeNull();
    const five = sent("satu", "dua", "tiga", "empat", "lima");
    expect(five).toHaveLength(FREE_MAX);
    expect(freeBlock("enam", [], five)).toContain("penuh");
    expect(freeBlock("enam", [], [...five.slice(1), { rideKey: "satu", status: "ditolak" }])).toBeNull();
  });

  it("is open from the session's start to an hour after it, and always in a trial", () => {
    const hours = { startsAt: "2027-01-06T16:40:00+07:00", endsAt: "2027-01-06T19:40:00+07:00" };
    const at = (time: string) => freeClosed(freeWindow(hours, false), Date.parse(`2027-01-06T${time}:00+07:00`));
    expect([at("16:39"), at("16:40"), at("20:39"), at("20:40")]).toEqual(["belum", null, null, "selesai"]);
    expect(freeClosed(freeWindow(hours, true), 0)).toBeNull();
    expect(freeClosed(freeWindow(null, false), 0)).toBeNull();
  });

  it("asks for a name and tidies it", () => {
    expect(freePhotoStartSchema.parse({ name: "  Kora   Kora ", size: 10 }).name).toBe("Kora Kora");
    for (const name of ["", "  ", "--", "ab", "x".repeat(61)]) expect(freePhotoStartSchema.safeParse({ name, size: 10 }).success).toBe(false);
  });

  it("takes only a key in the kelompok's own folder of that place", () => {
    const group = "00000000-0000-4000-8000-000000000001", id = "00000000-0000-4000-8000-000000000002";
    const key = `main-wam/foto-bebas/bns/${group}/${id}.jpg`;
    expect([isFreePhotoKeyOf(key, "bns", group), isFreePhotoKeyOf(key, "jtp1", group), isFreePhotoKeyOf(key, "bns", id)]).toEqual([true, false, false]);
  });
});
