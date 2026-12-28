import "server-only";
import { t as say, translator } from "@/lib/main-wam/i18n";
import { knownPicks, mealRows, mealsOnHome, mealsResult, MEALS, type MealPicks, type MealSave, type MealsBoard, type MealsSettings, type MealsView } from "@/lib/main-wam/makan";
import { choiceClosed, closesAtProblem, CHOICE_EDIT_MAX_DAYS } from "@/lib/main-wam/pilihan";
import { wibDate } from "@/lib/main-wam/rundown";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { csvCell } from "../responses";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { mainWamPeople } from "./people";
import { isPeserta, pesertaIds, testing } from "./pilihan";

/*
 * Vote menu makan on the server (owner, 28 Dec 2026): who may choose (every member of a kelompok; in mode uji the
 * penguji too), one meal saved at a time, and Admin's board. Before 202612280080 runs the vote is simply not shown.
 * The menus, shapes and pure rules: src/lib/main-wam/makan.ts.
 */

export const MEALS_MIGRATION = "202612280080_main_wam_vote_makan.sql";

const db = () => createPrivilegedClient();
const PAGE = 1000;
const tr = translator("id");
type Vote = { active: boolean; closesAt: string };
type PickRow = { employee_id: string; question: string; option: string };

const broken = (error: DbError): never => databaseError({ message: error.message ?? "", code: error.code });
const picksFrom = (rows: readonly Pick<PickRow, "question" | "option">[]): MealPicks => knownPicks(Object.fromEntries(rows.map(row => [row.question, row.option])));

/** The vote's switch and closing time; null before the migration. */
async function readVote(): Promise<Vote | null> {
  const { data, error } = await db().from("mw_meal_vote").select("active,closes_at").maybeSingle();
  if (error) return mwMissing(error) ? null : broken(error);
  return data ? { active: data.active, closesAt: data.closes_at } : null;
}

/** The vote with my picks; null when it is hidden, not for me, or before the migration. */
export async function mealsForMe(context: MainWamContext, now = new Date()): Promise<MealsView | null> {
  const vote = await readVote();
  if (!vote?.active || !(await testing(context) || await isPeserta(context.viewer.id))) return null;
  const { data, error } = await db().from("mw_meal_picks").select("question,option").eq("employee_id", context.viewer.id);
  if (error) return broken(error);
  return { closesAt: vote.closesAt, closed: choiceClosed(vote, now), picks: picksFrom(data ?? []) };
}

/** Beranda's card. Never fails Beranda: null on any error. */
export async function mealsForHome(context: MainWamContext, now = new Date()): Promise<MealsView | null> {
  try {
    const view = await mealsForMe(context, now);
    return view && mealsOnHome(view, now) ? view : null;
  } catch { return null; }
}

/** Saves one meal, all its questions at once (replacing what I chose there before), and answers the vote as it is now. */
export async function saveMeal(context: MainWamContext, input: MealSave, now = new Date()): Promise<MealsView> {
  const view = await mealsForMe(context, now);
  if (!view) throw new ServiceError(404, say("id", "makan.err.off"));
  if (view.closed) throw new ServiceError(409, say("id", "makan.err.closed"));
  const rows = mealRows(input);
  if (!rows) throw new ServiceError(422, say("id", "makan.err.incomplete"));
  const { error } = await db().from("mw_meal_picks")
    .upsert(rows.map(row => ({ ...row, employee_id: context.viewer.id, picked_at: now.toISOString() })), { onConflict: "employee_id,question" });
  if (error) mwFail(error, MEALS_MIGRATION);
  return { ...view, picks: { ...view.picks, ...picksFrom(rows) } };
}

/* ── Admin WAM 2026 → Menu makan ─────────────────────────────────────────────────────────────── */

async function everyPick(): Promise<Map<string, MealPicks>> {
  const rows: PickRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db().from("mw_meal_picks").select("employee_id,question,option").order("employee_id").order("question").range(from, from + PAGE - 1);
    if (error) return broken(error);
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) break;
  }
  const byPerson = new Map<string, PickRow[]>();
  for (const row of rows) byPerson.set(row.employee_id, [...(byPerson.get(row.employee_id) ?? []), row]);
  return new Map([...byPerson].map(([id, mine]) => [id, picksFrom(mine)]));
}

export async function mealsBoard(settings: MainWamContext["settings"], now = new Date()): Promise<MealsBoard> {
  const [vote, trial] = await Promise.all([readVote(), testing({ settings })]);
  if (!vote) return { migrated: false, active: false, closesAt: now.toISOString(), closed: false, testing: trial, meals: [], people: [], outside: 0 };
  const [ids, picks, people] = await Promise.all([pesertaIds(), everyPick(), mainWamPeople()]);
  const peserta = ids.map(id => ({ id, name: people.get(id)?.fullName ?? "Tanpa nama", department: people.get(id)?.department.trim() ?? "" }));
  return { migrated: true, active: vote.active, closesAt: vote.closesAt, closed: choiceClosed(vote, now), testing: trial, ...mealsResult(peserta, picks, tr) };
}

/** Show or hide the vote, or change until when it is open (from now, at most 14 days ahead). */
export async function setMeals(settings: MainWamContext["settings"], input: MealsSettings, now = new Date()): Promise<MealsBoard> {
  const problem = input.closesAt === undefined ? null : closesAtProblem(input.closesAt, now, CHOICE_EDIT_MAX_DAYS);
  if (problem) throw new ServiceError(422, problem, { closesAt: [problem] });
  const { error } = await db().from("mw_meal_vote").update({
    ...(input.active === undefined ? {} : { active: input.active }), ...(input.closesAt === undefined ? {} : { closes_at: input.closesAt }), updated_at: now.toISOString(),
  }).eq("id", true);
  if (error) mwFail(error, MEALS_MIGRATION);
  return mealsBoard(settings, now);
}

/** One row per peserta, one column per meal. UTF-8 with BOM, comma, CRLF (as the repo's other exports). */
export async function mealsCsv(settings: MainWamContext["settings"], now = new Date()): Promise<{ filename: string; csv: string }> {
  const board = await mealsBoard(settings, now);
  const lines = [["Nama", "Departemen", ...board.meals.map((meal, index) => `${meal.title} (${MEALS[index].place})`)],
    ...board.people.map(person => [person.name, person.department, ...person.picks.map(pick => pick || "Belum memilih")])];
  return { filename: `menu-makan-${wibDate(now.toISOString())}.csv`, csv: `\uFEFF${lines.map(line => line.map(csvCell).join(",")).join("\r\n")}\r\n` };
}
