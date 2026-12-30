import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { UJI_CLEARED, UJI_SILENT, ujiCountText, ujiHasResults } from "./reset-uji";

const sql = readFileSync("supabase/migrations/wam-2026/202612290050_main_wam_reset_uji.sql", "utf8");
const targets = [...sql.matchAll(/^\s+\(\d+, '(\w+)', '(\w+)', '((?:[^']|'')*)'/gm)].map(([, part, table, cond]) => ({ part, table, cond }));

it("tells the admin every kind of row the database clears, and nothing else", () => {
  const shown = UJI_CLEARED.flatMap(line => line.parts.map(part => part.key));
  expect(targets.length).toBeGreaterThan(30);
  expect([...shown, ...UJI_SILENT].sort()).toEqual([...new Set([...targets.map(target => target.part), "game_dibuka"])].sort());
});

it("never lists content, people's choices or another app's table as a test result", () => {
  const tables = new Set(targets.map(target => target.table));
  for (const kept of ["employees", "mw_settings", "mw_testers", "mw_sessions", "mw_groups", "mw_group_members", "mw_award_seats", "mw_award_tables", "mw_trip_seats", "mw_trips", "mw_meal_picks", "mw_choice_answers", "mw_choices",
    "mw_checklist_checks", "mw_missions", "mw_gts_spots", "mw_gts_slots", "mw_gts_bank", "mw_bingo_cells", "mw_wahana_rides", "mw_karaoke_battles", "mw_vote_options", "mw_quizzes", "mw_quiz_questions", "mw_photographer_photos", "mw_silent_feedback"]) expect(tables, kept).not.toContain(kept);
  // Every other table is WAM 2026's own; the shared ones are always narrowed.
  for (const { table, cond } of targets) if (!table.startsWith("mw_")) expect(cond, table).toMatch(/mw_notes|mw[okcp]_/);
});

it("says the counts in words", () => {
  const momen = UJI_CLEARED.find(line => line.label === "Momen")!.parts;
  expect(ujiCountText(momen, { foto: 12, komentar: 6, reaksi: 0 })).toBe("12 foto, 6 komentar");
  expect(ujiCountText(momen, {})).toBe("kosong");
  expect(ujiHasResults({ foto: 0 })).toBe(false);
  expect(ujiHasResults({ foto: 1 })).toBe(true);
});
