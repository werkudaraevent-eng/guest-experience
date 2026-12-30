import { describe, expect, it } from "vitest";
import { bingoClosed, bingoDoorText, bingoGateInForce, bingoPhase, bingoShownHours, type BingoGate } from "./bingo";
import { bingoItem } from "./lapangan";
import type { BingoLayar } from "./layar";

const at = (time: string, day = "06") => `2027-01-${day}T${time}:00+07:00`;
const ms = (time: string) => Date.parse(at(time));
const hours = { startsAt: at("16:40"), endsAt: at("19:40") };
const press = (state: BingoGate["state"], time: string, day?: string): BingoGate => ({ state, at: at(time, day) });
/** As the server hands it out at that moment. */
const seen = (gate: BingoGate | null, now: string) => ({ ...hours, gate: bingoGateInForce(gate, hours, ms(now)) });

describe("Buka and Tutup of the BNS game", () => {
  it("leaves the game to its hours without a press: no photo before the start or after the end", () => {
    const shut = (now: string, trial = false) => bingoClosed(seen(null, now), trial, ms(now));
    expect(["16:39", "16:40", "19:39", "19:40"].map(now => shut(now))).toEqual(["belum", null, null, "selesai"]);
    expect([shut("10:00", true), shut("20:00", true)]).toEqual([null, null]);
  });

  it("opens early on Buka for that day only, still closes by itself, and Tutup keeps it shut until somebody opens it", () => {
    const early = press("buka", "15:00");
    expect(["15:30", "17:00", "19:40"].map(now => bingoPhase(seen(early, now), ms(now)))).toEqual(["jalan", "jalan", "selesai"]);
    expect(bingoDoorText(seen(early, "15:30"), ms("15:30"))).toBe("Dibuka lebih awal. Tutup sendiri 19.40");
    expect(bingoPhase(seen(press("buka", "10:00", "02"), "15:30"), ms("15:30"))).toBe("belum");
    const back = press("tutup", "15:40");
    expect(["15:50", "16:40"].map(now => bingoPhase(seen(back, now), ms(now)))).toEqual(["selesai", "selesai"]);
    expect(bingoDoorText(seen(back, "15:50"), ms("15:50"))).toBe("Ditutup panitia 15.40, sampai dibuka lagi");
  });

  it("closes at once on Tutup, in mode uji too, and stays closed", () => {
    const now = seen(press("tutup", "18:00"), "18:30");
    expect([bingoClosed(now, false, ms("18:30")), bingoClosed(now, true, ms("18:30"))]).toEqual(["selesai", "selesai"]);
    expect(bingoShownHours(now)).toEqual({ startsAt: hours.startsAt, endsAt: at("18:00") });
  });

  it("stays open past the end after a Buka pressed there, until Tutup", () => {
    const now = seen(press("buka", "19:45"), "20:30");
    expect(bingoClosed(now, false, ms("20:30"))).toBeNull();
    expect(bingoShownHours(now)).toBeNull();
    expect(bingoDoorText(now, ms("20:30"))).toMatch(/^Dibuka lagi\./);
  });

  it("gives Lapangan the one button that fits", () => {
    const item = (gate: BingoGate | null, now: string) => bingoItem({ ...seen(gate, now), waiting: 0, done: 5, total: 54 } as unknown as BingoLayar, new Date(at(now)));
    const labels = (gate: BingoGate | null, now: string) => { const { front, actions } = item(gate, now); return [front, ...actions.map(action => action.label)]; };
    expect(labels(null, "16:00")).toEqual([false]);
    expect(labels(null, "18:00")).toEqual([true, "Tutup game"]);
    expect(labels(press("tutup", "18:00"), "18:05")).toEqual([true, "Buka lagi"]);
    expect(labels(null, "19:45")).toEqual([false]);
    expect(labels(press("buka", "19:45"), "19:50")).toEqual([true, "Tutup game"]);
    expect(item(press("tutup", "18:00"), "18:05").status).toBe("Ditutup panitia 18.00, sampai dibuka lagi.");
  });
});
