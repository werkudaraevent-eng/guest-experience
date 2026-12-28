import { describe, expect, it } from "vitest";
import { keepVoterPlaces, type KaraokeLayar, type LayarView } from "./layar";
import { sampleLayar } from "./layar-sample";

describe("keepVoterPlaces", () => {
  const view = (ids: string[], activeId = "b1") => ({ ...sampleLayar("karaoke", new Date("2027-01-05T13:00:00Z")) as KaraokeLayar, activeId, voters: ids.map(id => ({ id, initials: id, photo: null })) });
  const ids = (layar: LayarView) => (layar as KaraokeLayar).voters.map(voter => voter.id);
  it("a changed score keeps its place, newcomers follow, and the next kelompok starts anew", () => {
    expect(ids(keepVoterPlaces(view(["a", "b"]), view(["b", "c", "a"])))).toEqual(["a", "b", "c"]);
    expect(ids(keepVoterPlaces(view(["a", "b"]), view(["b", "a"], "b2")))).toEqual(["b", "a"]);
  });
});
