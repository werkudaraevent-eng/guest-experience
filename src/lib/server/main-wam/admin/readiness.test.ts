import { beforeEach, describe, expect, it, vi } from "vitest";

/* Ringkasan, "Yang belum beres": who can be guessed in Guess the Person (a face and five clues). */

vi.mock("server-only", () => ({}));
let people: { data: unknown; error: unknown };
vi.mock("../../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: () => {
      const query: Record<string, unknown> = {};
      let listed = false;
      for (const name of ["eq", "is", "or", "not", "limit"]) query[name] = () => query;
      query.select = (columns: string) => { listed = columns === "image_key,clues"; return query; };
      query.then = (done: (value: unknown) => unknown) => Promise.resolve(listed ? people : { count: 0, error: null }).then(done);
      return query;
    },
  }),
}));
const { readinessItems } = await import("./readiness");

const five = [1, 2, 3, 4, 5].map(n => ({ text: `Clue ${n}`, image_key: null }));
const clueItem = async () => (await readinessItems()).find(item => item.key === "clue");

describe("Guess the Person in Yang belum beres", () => {
  beforeEach(() => { people = { data: [], error: null }; });

  it("says nobody can be guessed while there are only photos without clues", async () => {
    people.data = [{ image_key: "berang.jpg", clues: [] }, { image_key: "lemur.jpg", clues: [] }];
    expect(await clueItem()).toMatchObject({ done: false, note: "Belum ada orang dengan foto wajah dan lima clue. Game belum bisa dimainkan." });
  });

  it("counts a face and five clues, and is done once everyone has them", async () => {
    people.data = [{ image_key: "a.jpg", clues: five }, { image_key: null, clues: five }];
    expect(await clueItem()).toMatchObject({ done: false, note: "1 dari 2 orang siap. Yang lain belum punya foto wajah atau lima clue." });
    people.data = [{ image_key: "a.jpg", clues: five }];
    expect(await clueItem()).toMatchObject({ done: true, note: "1 orang siap ditebak." });
  });

  it("leaves the line out before the clues' migration", async () => {
    people = { data: null, error: { code: "42703", message: "column does not exist" } };
    expect(await clueItem()).toBeUndefined();
  });
});
