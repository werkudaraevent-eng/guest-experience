import { describe, expect, it } from "vitest";
import { awardActionSchema, awardRows, karaokeTop, nextReveal, parseScene, parseSnapshot, placeLabel, previousReveal, sceneText, screenScene, snapshotOf, type AwardScene } from "./award-night";
import { EMPTY_SCORES, type GroupStanding } from "./klasemen";

const id = (n: number) => `00000000-0000-4000-a000-00000000000${n}`;
const group = (n: number, misi: number): GroupStanding => ({ id: id(n), number: n, name: `Tim ${n}`, members: [], scores: { ...EMPTY_SCORES, misi } });
const groups = [group(1, 50), group(2, 90), group(3, 70), group(4, 70)];

describe("the scene", () => {
  it("reads back what it saves, and anything else is the empty screen", () => {
    const scenes: AwardScene[] = [{ kind: "kosong" }, { kind: "karaoke" }, { kind: "tampil", groupId: id(1) }, { kind: "peringkat", position: 6 }, { kind: "final" }];
    scenes.forEach(scene => expect(parseScene(sceneText(scene))).toEqual(scene));
    ["", null, "tampil:x", "peringkat:0", "juara"].forEach(text => expect(parseScene(text)).toEqual({ kind: "kosong" }));
    expect(awardActionSchema.safeParse({ action: "layar", scene: "peringkat:0" }).success).toBe(false);
  });

  it("goes from the last place to the first, then the whole table, and back the same way", () => {
    const steps: string[] = [];
    let scene: AwardScene | null = { kind: "kosong" };
    while ((scene = nextReveal(scene, 4))) steps.push(sceneText(scene));
    expect(steps).toEqual(["peringkat:4", "peringkat:3", "peringkat:2", "peringkat:1", "final"]);
    const back: string[] = [];
    scene = { kind: "final" };
    while ((scene = previousReveal(scene, 4))) back.push(sceneText(scene));
    expect(back).toEqual(["peringkat:1", "peringkat:2", "peringkat:3", "peringkat:4", "kosong"]);
    expect(nextReveal({ kind: "kosong" }, 0)).toBeNull();
  });
});

describe("what the big screen gets", () => {
  const from = { rows: awardRows(groups), groups, top: [id(4), id(2), id(1)] };

  it("holds only the places revealed so far, with one rank for the same total", () => {
    const scene = screenScene({ kind: "peringkat", position: 3 }, from);
    expect(scene).toEqual({ kind: "peringkat", count: 4, rows: [{ position: 3, rank: 2, number: 4, name: "Tim 4", total: 70 }, { position: 4, rank: 4, number: 1, name: "Tim 1", total: 50 }] });
    expect(JSON.stringify(scene)).not.toMatch(/Tim 2|Tim 3|90/);
  });
  it("shows no ranking without locked scores", () => {
    expect(screenScene({ kind: "final" }, { ...from, rows: null })).toEqual({ kind: "kosong" });
    expect(screenScene({ kind: "peringkat", position: 4 }, { ...from, rows: null })).toEqual({ kind: "kosong" });
  });
  it("names the Karaoke three in kelompok order, without rank or points", () => {
    expect(screenScene({ kind: "karaoke" }, from)).toEqual({ kind: "karaoke", teams: [1, 2, 4].map(n => ({ number: n, name: `Tim ${n}` })) });
  });
  it("says Juara for the first three only", () => expect([1, 3, 4].map(placeLabel)).toEqual(["Juara 1", "Juara 3", "Peringkat 4"]));
});

describe("the kept scores", () => {
  it("survive a round trip, a score added later counts 0, and a broken one is refused", () => {
    const kept = JSON.parse(JSON.stringify(snapshotOf(groups, [{ id: id(2) }])));
    expect(parseSnapshot(kept)?.groups.map(item => item.scores.misi)).toEqual([50, 90, 70, 70]);
    expect(kept.groups[0]).not.toHaveProperty("members");
    delete kept.groups[0].scores.karaoke;
    expect(parseSnapshot(kept)?.groups[0].scores.karaoke).toBe(0);
    expect(parseSnapshot({ groups: [] })).toBeNull();
    expect(parseSnapshot(null)).toBeNull();
  });
});

describe("the Karaoke Top 3", () => {
  it("takes the best three that were scored and tells a tie at the edge", () => {
    expect(karaokeTop(groups, new Map([[id(1), 500], [id(2), 900]])).top.map(item => item.number)).toEqual([2, 1]);
    const { top, tie } = karaokeTop(groups, new Map([[id(1), 500], [id(2), 900], [id(3), 700], [id(4), 500]]));
    expect([top.map(item => item.number), tie]).toEqual([[2, 3, 1], true]);
  });
});
