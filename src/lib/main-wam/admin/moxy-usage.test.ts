import { describe, expect, it } from "vitest";
import { costOf } from "@/lib/ai/prices";
import { costText, moxyUsageOf, usageDayText } from "./moxy-usage";

const tokens = (model: string, input: number, output: number) => ({ model, input, cacheRead: 0, cacheWrite: 0, output });

describe("costOf", () => {
  it("prices each kind of token by the million", () => {
    expect(costOf("claude-sonnet-5-5", { input: 1_000_000, cacheRead: 1_000_000, cacheWrite: 1_000_000, output: 1_000_000 })).toBeCloseTo(2 + 0.1 + 2.5 + 10);
    expect(costOf("claude-haiku-4-5-20251001", { input: 1_000_000, cacheRead: 0, cacheWrite: 0, output: 0 })).toBeCloseTo(1);
  });
  it("does not guess the price of a model it does not know", () => {
    expect(costOf("model-contoh", { input: 10, cacheRead: 0, cacheWrite: 0, output: 10 })).toBeNull();
  });
});

describe("moxyUsageOf", () => {
  it("adds the days up, but takes the people from the whole period", () => {
    const usage = moxyUsageOf({ people: 3, days: [
      { day: "2027-01-06", questions: 4, people: 3, failed: 1, models: [tokens("claude-sonnet-5-5", 500_000, 100_000)] },
      { day: "2027-01-05", questions: 2, people: 2, failed: 0, models: [tokens("claude-sonnet-5-5", 500_000, 0)] },
    ] });
    expect(usage).toMatchObject({ migrated: true, people: 3, questions: 6, failed: 1, unpriced: [] });
    expect(usage.cost).toBeCloseTo(3);
    expect(usage.days.map(day => day.cost)).toEqual([2, 1]);
  });
  it("names a model without a price and leaves it out of the cost; one that used nothing is not named", () => {
    const usage = moxyUsageOf({ people: 1, days: [{ day: "2027-01-06", questions: 3, people: 1, failed: 1, models: [tokens("model-contoh", 10, 10), tokens("model-gagal", 0, 0), tokens("claude-sonnet-5-5", 500_000, 0)] }] });
    expect(usage.unpriced).toEqual(["model-contoh"]);
    expect(usage.cost).toBeCloseTo(1);
  });
  it("is empty for an empty summary", () => {
    expect(moxyUsageOf(null)).toMatchObject({ people: 0, questions: 0, days: [] });
  });
});

it("writes costs and days in Indonesian", () => {
  expect(costText(1234.5, false)).toBe("US$1.234,50");
  expect(costText(0.004, false)).toBe("< US$0,01");
  expect(costText(0, false)).toBe("US$0,00");
  expect(costText(0, true)).toBe("Belum diketahui");
  expect(usageDayText("2027-01-05")).toBe("Sel, 5 Jan");
});
