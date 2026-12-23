import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const award = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("./carbon-answer", () => ({ readCarbonAnswer: vi.fn(), writeCarbonAnswer: async (_id: string, answer: object) => ({ ...answer, answeredAt: "x" }) }));
vi.mock("../panitia/common", () => ({ limitPerPerson: vi.fn(async () => undefined) }));
vi.mock("../panitia/carbon", () => ({ gatherCarbon: vi.fn(), seatsPerTrip: vi.fn() }));
vi.mock("../viewer", () => ({ viewerRoom: vi.fn() }));
vi.mock("../demo", () => ({ demoOn: vi.fn(), demoPlaceFor: vi.fn() }));
vi.mock("../lang", () => ({ readLang: vi.fn(async () => "id") }));
vi.mock("../poin", () => ({ awardCarbon: award }));

import { saveMyCarbon } from "./carbon";

/* A Navigator WAM fills their own Jejak karbon like everyone, but earns no points for it (owner, 23 Dec 2026). */

const context = (position: string) => ({ viewer: { id: "me-1", position }, settings: { event: { endDate: "2027-01-07" } } }) as unknown as Parameters<typeof saveMyCarbon>[0];
const NOW = new Date("2027-01-05T10:00:00+07:00");
const answer = { own: null, bottles: 2, laptopHours: 3, phoneCharges: 1 };
beforeEach(() => award.mockClear());

describe("saveMyCarbon and points", () => {
  it("saves a Navigator's own answer without points", async () => {
    await expect(saveMyCarbon(context("Intern"), answer, NOW)).resolves.toMatchObject(answer);
    expect(award).not.toHaveBeenCalled();
  });

  it("still gives a participant their points (Internal Audit is not a Navigator)", async () => {
    await saveMyCarbon(context("Internal Audit"), answer, NOW);
    expect(award).toHaveBeenCalledWith("me-1", expect.objectContaining(answer));
  });
});
