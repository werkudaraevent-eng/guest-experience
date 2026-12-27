import { awardRows, karaokeTop, parseScene, screenScene, type AwardAdminData } from "./award-night";
import { EMPTY_SCORES, type GroupStanding } from "./klasemen";
import type { AwardLayar } from "./layar";
import { SAMPLE_GROUPS_V2 } from "./sample-v2";

/* Award Night with invented numbers, for the previews only. */

const groups: GroupStanding[] = SAMPLE_GROUPS_V2.slice(0, 6).map(({ id, number, name }, i) => (
  { id, number, name, members: [], scores: { ...EMPTY_SCORES, misi: [2140, 2415, 1980, 2230, 2065, 1890][i], karaoke: [812, 874, 760, 905, 798, 741][i] } }));
const rows = awardRows(groups);
const { top } = karaokeTop(groups, new Map(groups.map(group => [group.id, group.scores.karaoke])));

/** `scene` as it is saved; `tampil` alone picks the first of the three. */
export function sampleAwardLayar(scene: string, now: Date): AwardLayar {
  const picked = parseScene(scene === "tampil" ? `tampil:${top[0].id}` : scene);
  return { game: "award-night", now: now.toISOString(), sample: true, scene: screenScene(picked, { rows, groups, top: top.map(item => item.id) }) };
}
/** `locked`: the same evening after the lock, with one kelompok still earning points. */
export const sampleAwardAdmin = (locked = false): AwardAdminData => ({
  migrated: true, lockedAt: locked ? "2027-01-07T12:30:00Z" : null, lockedBy: locked ? "Admin Contoh" : null,
  rows: locked ? rows.map(row => (row.position === 5 ? { ...row, now: row.total + 150 } : row)) : rows, waiting: { misi: 4, bingo: 0, wahana: 2 }, karaokeOpen: false,
  karaoke: top, karaokeTie: false, karaokeScored: { done: 6, total: 6 }, scene: "kosong", path: "/layar/contoh/award-night",
});
