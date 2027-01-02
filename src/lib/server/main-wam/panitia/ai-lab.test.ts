import { beforeEach, describe, expect, it, vi } from "vitest";

/* What the AI Lab control is handed: the jury's vote and not the participants', and the files even when the votes cannot be read. */

const state = vi.hoisted(() => ({ fails: false }));
vi.mock("server-only", () => ({}));
vi.mock("../ai-lab", () => ({ labBoard: async () => ({ phase: "buka", groups: [] }) }));
vi.mock("../spill", () => ({ spillNow: async () => ({ texts: {} }) }));
vi.mock("../vote", () => ({ voteBoard: async () => {
  if (state.fails) throw new Error("vote");
  return { sessions: [{ id: "umum", title: "AI Lab favorit", status: "dibuka", voters: 9, settings: { coe: false } }, { id: "juri", title: "AI Workshop", status: "menunggu", voters: 0, settings: { coe: true, criteria: { list: ["x"] } } }] };
} }));
const { labControl } = await import("./ai-lab");
beforeEach(() => { state.fails = false; });

describe("labControl", () => {
  it("picks the jury's vote, without how it is judged", async () => {
    expect(await labControl(new Date("2027-01-06T05:00:00Z"))).toEqual({ now: "2027-01-06T05:00:00.000Z", board: { phase: "buka", groups: [] }, hidden: true, vote: { id: "juri", title: "AI Workshop", status: "menunggu", voters: 0 } });
  });
  it("still shows the files when the votes cannot be read", async () => {
    state.fails = true;
    expect((await labControl(new Date())).vote).toBeNull();
  });
});
