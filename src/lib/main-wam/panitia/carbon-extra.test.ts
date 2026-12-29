import { describe, expect, it } from "vitest";
import { carbonPageView, personalCarbonDataFrom, personalCarbonEstimate } from "../peserta/carbon-saya";
import { carbonView } from "../peserta/carbon";
import { sampleCarbon, sampleCarbonData, samplePersonalData } from "../peserta/sample";
import { CARBON_FACTORS } from "./carbon";
import { carbonExtraSchema, extraKg, extraTotals, NO_EXTRAS, type CarbonExtraInput } from "./carbon-extra";

/* What the panitia add to Jejak karbon: the same factors, counted once for the event and shared evenly. */

const NOW = new Date("2027-01-05T10:00:00+07:00");
const list: CarbonExtraInput[] = [
  { kind: "makan", note: "", portions: 120 },
  { kind: "perjalanan", note: "", vehicle: "mobil", km: 15, vehicles: 2, roundTrip: true },
  { kind: "perjalanan", note: "", vehicle: "bus", km: 10, vehicles: 1, roundTrip: false },
  { kind: "sampah", note: "", kg: 40 },
];

describe("an entry", () => {
  it("is counted with the event's own factors", () => {
    expect(extraKg(list[0])).toBeCloseTo(120 * CARBON_FACTORS.makanPerPorsi);
    expect(extraKg(list[1])).toBeCloseTo(15 * 2 * 2 * CARBON_FACTORS.mobilPerKm);
    expect(extraKg(list[2])).toBeCloseTo(10 * CARBON_FACTORS.busPerBusKm);
    expect(extraKg(list[3])).toBeCloseTo(40 * CARBON_FACTORS.sampahPerKg);
  });

  it("refuses nothing, too much, half a portion and an unknown kind", () => {
    const ok = (value: unknown) => carbonExtraSchema.safeParse(value).success;
    for (const input of list) expect(ok(input)).toBe(true);
    expect(ok({ kind: "makan", note: "", portions: 0 })).toBe(false);
    expect(ok({ kind: "makan", note: "", portions: 1.5 })).toBe(false);
    expect(ok({ kind: "makan", note: "", portions: 50_000 })).toBe(false);
    expect(ok({ kind: "sampah", note: "", kg: 0 })).toBe(false);
    expect(ok({ kind: "sampah", note: "x".repeat(61), kg: 1 })).toBe(false);
    expect(ok({ kind: "perjalanan", note: "", vehicle: "pesawat", km: 5, vehicles: 1, roundTrip: true })).toBe(false);
    expect(ok({ kind: "air", note: "", kg: 1 })).toBe(false);
  });
});

describe("the event and a participant", () => {
  const extra = extraTotals(list);
  const sum = list.reduce((total, input) => total + extraKg(input), 0);

  it("nothing added changes nothing", () => {
    expect(sampleCarbon({ extra: NO_EXTRAS })).toEqual(sampleCarbon());
    expect(sampleCarbon().parts.sampah).toBe(0);
  });

  it("adds every entry to the event once, waste as a source of its own", () => {
    const before = sampleCarbon();
    const after = sampleCarbon({ extra });
    expect(after.kg - before.kg).toBeCloseTo(sum);
    expect(after.parts.hotel).toBe(before.parts.hotel);
    const view = carbonView(after, NOW);
    if (view.kind !== "ada") throw new Error("nothing");
    const by = Object.fromEntries(view.sources.map(source => [source.key, source.note]));
    expect(by.makan).toBe("1.560 porsi");
    expect(by.perjalanan).toBe("Kereta, shuttle, perjalanan tambahan");
    expect(by.sampah).toBe("40 kg sampah");
    expect(view.sources.reduce((total, source) => total + source.percent, 0)).toBe(100);
  });

  it("gives each participant an even share: all shares together are what was added", () => {
    const overall = sampleCarbon({ extra });
    const people = sampleCarbonData.people;
    const data = personalCarbonDataFrom({ people, nights: 3, roomOccupants: 2, trips: [], seatCount: new Map(), mySeats: new Set(), sessions: [], overall });
    const mine = personalCarbonEstimate(data);
    expect(mine.tiles.tambahan * people).toBeCloseTo(sum);
    expect(mine.kg).toBeCloseTo(mine.tiles.kamar + mine.tiles.tambahan);
    expect(mine.parts.sampah * people).toBeCloseTo(extra.kg.sampah);
  });

  it("a person who travels on their own keeps the shared trips; their own trip only replaces the group's", () => {
    const own = { own: { from: "Magelang", mode: "motor" as const, km: 100, roundTrip: false }, bottles: 0, laptopHours: 0, phoneCharges: 0 };
    const share = { makan: 1, perjalanan: 2, sampah: 3 };
    const result = personalCarbonEstimate({ ...samplePersonalData, extra: share }, own);
    expect(result.tiles.perjalanan).toBeCloseTo(100 * CARBON_FACTORS.motorPerKm);
    expect(result.parts.perjalanan).toBeCloseTo(100 * CARBON_FACTORS.motorPerKm + 2);
    const view = carbonPageView(result, sampleCarbon({ extra }), NOW).mine;
    expect(view.kind === "ada" && view.sources.find(source => source.key === "sampah")?.note).toBe("Dibagi rata semua peserta");
  });
});
