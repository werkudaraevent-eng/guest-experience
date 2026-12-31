import { describe, expect, it } from "vitest";
import { costOf } from "@/lib/ai/prices";
import { aiUsageOf, costText, usageDayText } from "./ai-usage";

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

describe("aiUsageOf", () => {
  it("adds the days up and lists the tasks by cost, with their names", () => {
    const usage = aiUsageOf({
      people: 3,
      tasks: [
        { task: "moxy", calls: 2, failed: 0, models: [tokens("claude-sonnet-5-5", 500_000, 0)] },
        { task: "momen_kualitas", calls: 4, failed: 1, models: [tokens("claude-sonnet-5-5", 500_000, 100_000)] },
        { task: "tugas_lama", calls: 0, failed: 0, models: [] },
      ],
      days: [
        { day: "2027-01-06", calls: 4, failed: 1, models: [tokens("claude-sonnet-5-5", 500_000, 100_000)] },
        { day: "2027-01-05", calls: 2, failed: 0, models: [tokens("claude-sonnet-5-5", 500_000, 0)] },
      ],
    });
    expect(usage).toMatchObject({ migrated: true, people: 3, calls: 6, failed: 1, unpriced: false, models: [] });
    expect(usage.cost).toBeCloseTo(3);
    expect(usage.days.map(day => day.cost)).toEqual([2, 1]);
    expect(usage.tasks.map(task => [task.label, task.cost])).toEqual([["Penilaian posting Timeline", 2], ["Moxy", 1], ["tugas_lama", 0]]);
  });
  it("names a model without a price once and leaves it out of the cost; one that used nothing is not named", () => {
    const models = [tokens("model-contoh", 10, 10), tokens("model-gagal", 0, 0), tokens("claude-sonnet-5-5", 500_000, 0)];
    const usage = aiUsageOf({ people: 1, tasks: [{ task: "moxy", calls: 3, failed: 1, models }], days: [{ day: "2027-01-06", calls: 3, failed: 1, models }] });
    expect(usage).toMatchObject({ unpriced: true, models: ["model-contoh"] });
    expect(usage.cost).toBeCloseTo(1);
  });
  it("is empty for an empty summary", () => {
    expect(aiUsageOf(null)).toMatchObject({ people: 0, calls: 0, tasks: [], days: [] });
  });
});

it("writes costs and days in Indonesian", () => {
  expect(costText(1234.5, false)).toBe("US$1.234,50");
  expect(costText(0.004, false)).toBe("< US$0,01");
  expect(costText(0, false)).toBe("US$0,00");
  expect(costText(0, true)).toBe("Belum diketahui");
  expect(usageDayText("2027-01-05")).toBe("Sel, 5 Jan");
});
