import { describe, expect, it } from "vitest";
import { carbonFilled, DEFAULT_POINT_RULES, gratitudePoints, instanEarns, interactionEarns, momenEarns, momenNextAt, plainRules, pointRulesFromRow, pointRulesSchema, postPoints } from "./poin";

const rules = DEFAULT_POINT_RULES;
const now = new Date("2027-01-05T10:00:00+07:00");

describe("Momen points", () => {
  it("the first post earns, the next one only after the pause (60 minutes), with no daily cap", () => {
    expect(momenEarns(null, now, rules)).toBe(true);
    expect(momenEarns("2027-01-05T09:30:00+07:00", now, rules)).toBe(false);
    expect(momenEarns("2027-01-05T09:00:00+07:00", now, rules)).toBe(true);
    expect(momenNextAt("2027-01-05T09:30:00+07:00", rules)?.toISOString()).toBe("2027-01-05T03:30:00.000Z");
  });

  it("gratitude adds a bonus between min and max only when the AI finds it", () => {
    expect(gratitudePoints(20, rules)).toBe(0);
    expect(gratitudePoints(50, rules)).toBe(10);
    expect(gratitudePoints(100, rules)).toBe(50);
    expect(gratitudePoints(75, rules)).toBe(30);
  });
});

describe("what a post is worth", () => {
  const of = (verdict: "berkualitas" | "ragu" | "spam" | "ai", face: boolean | null = null, from = rules) => postPoints({ verdict, face }, from);
  it("follows its quality: a face in a good post earns more, a doubt little, and no judgement the ordinary points", () => {
    expect([of("berkualitas"), of("berkualitas", false), of("berkualitas", true), of("ragu"), of("ragu", true), postPoints(null, rules)]).toEqual([20, 20, 30, 5, 5, 20]);
  });
  it("is what a held post gets back when the panitia call it fine", () => {
    expect([of("spam"), of("ai", true)]).toEqual([20, 30]);
  });
  it("never earns less for a face or more for a doubt, and nothing while posts earn nothing", () => {
    expect(of("berkualitas", true, { ...rules, momenPeoplePoints: 0 })).toBe(20);
    expect(of("ragu", null, { ...rules, momenDoubtPoints: 50 })).toBe(20);
    expect(of("berkualitas", true, { ...rules, momenPoints: 0 })).toBe(0);
  });
  it("is the same for every post before migration 202612310030", () => {
    const old = plainRules(rules);
    expect([of("berkualitas", true, old), of("ragu", null, old)]).toEqual([20, 20]);
    expect(old.interactionHalfUntil).toBe(0);
  });
});

describe("Jejak karbon points", () => {
  it("count when anything is filled, not only a complete answer", () => {
    expect(carbonFilled({ own: null, bottles: 0, laptopHours: 0, phoneCharges: 0 })).toBe(false);
    expect(carbonFilled({ own: null, bottles: 2, laptopHours: 0, phoneCharges: 0 })).toBe(true);
    expect(carbonFilled(null)).toBe(false);
  });
});

describe("points for reactions and comments", () => {
  it("are small, and a cap of 0 a day turns both off", () => {
    expect(interactionEarns(rules)).toEqual({ reaction: 2, comment: 5, dailyMax: 30, halfUntil: 90 });
    expect(interactionEarns({ ...rules, interactionDailyMax: 0 })).toMatchObject({ reaction: 0, comment: 0 });
    // Not above the full part: the day ends there.
    expect(interactionEarns({ ...rules, interactionHalfUntil: 30 }).halfUntil).toBeNull();
  });
});

describe("points for an Instan", () => {
  it("are fewer than a Timeline post's, stop at the day's cap, and a cap of 0 turns them off", () => {
    expect(instanEarns(rules)).toBe(5);
    expect(instanEarns(rules)).toBeLessThan(rules.momenPoints);
    expect([25, 28, 30, 40].map(earned => instanEarns(rules, earned))).toEqual([5, 2, 0, 0]);
    expect(instanEarns({ ...rules, instanDailyMax: 0 })).toBe(0);
  });
});

describe("the rules Admin sets", () => {
  it("fall back to the defaults and refuse a minimum above the maximum", () => {
    expect(pointRulesFromRow(null)).toEqual(DEFAULT_POINT_RULES);
    expect(pointRulesFromRow({ momen_points: 25, momen_cooldown_min: 30, gratitude_min: 5, gratitude_max: 40, karbon_points: 15, reaction_points: 1, comment_points: 3, interaction_daily_max: 20, instan_points: 4, instan_daily_max: 12, momen_people_points: 35, momen_doubt_points: 0, interaction_half_until: 60 })).toEqual({ momenPoints: 25, momenCooldownMin: 30, gratitudeMin: 5, gratitudeMax: 40, karbonPoints: 15, reactionPoints: 1, commentPoints: 3, interactionDailyMax: 20, instanPoints: 4, instanDailyMax: 12, momenPeoplePoints: 35, momenDoubtPoints: 0, interactionHalfUntil: 60 });
    expect(pointRulesSchema.safeParse({ ...DEFAULT_POINT_RULES, gratitudeMin: 60 }).success).toBe(false);
  });
});
