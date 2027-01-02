import "server-only";
import { randomUUID } from "node:crypto";
import { t as say, translator } from "@/lib/main-wam/i18n";
import {
  affectedBy, chooseAgain, knownPicks, mealRows, mealsMenuSchema, mealsOnHome, mealsResult, MEALS, settleMenu, shownMenu,
  type MealMenuAnswer, type MealMenuInput, type MealPicks, type MealSave, type MealsBoard, type MealsMenu, type MealsSettings, type MealsView,
} from "@/lib/main-wam/makan";
import { choiceClosed, closesAtProblem, CHOICE_EDIT_MAX_DAYS } from "@/lib/main-wam/pilihan";
import { wibDate } from "@/lib/main-wam/rundown";
import { sniffDrinkPhoto, squarePhoto } from "../coffee/menu";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { csvCell } from "../responses";
import { sharedRead } from "../shared-read";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing, mwWaiting, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { mainWamPeople } from "./people";
import { isPeserta, isPesertaShown, pesertaIds, testing } from "./pilihan";

/*
 * Vote menu makan on the server (owner, 28 Dec 2026): who may choose (every member of a kelompok; in mode uji the
 * penguji too), one meal saved at a time, and Admin's board. Before 202612280080 runs the vote is simply not shown.
 * The menu is changed in Admin (owner, 29 Dec 2026) and stands beside the switch, in mw_meal_vote.menu; before
 * 202612290010 runs, and until the first change, it is the first menu (MEALS).
 * The shapes and pure rules: src/lib/main-wam/makan.ts.
 */

export const MEALS_MIGRATION = "202612280080_main_wam_vote_makan.sql";
export const MEALS_MENU_MIGRATION = "202612290010_main_wam_menu_makan.sql";

const db = () => createPrivilegedClient();
const PAGE = 1000;
const tr = translator("id");
/** `version` null: the menu cannot be changed yet (before MEALS_MENU_MIGRATION). */
type Vote = { active: boolean; closesAt: string; menu: MealsMenu; version: number | null };
type PickRow = { employee_id: string; question: string; option: string };

const broken = (error: DbError): never => databaseError({ message: error.message ?? "", code: error.code });
const picksFrom = (rows: readonly Pick<PickRow, "question" | "option">[]): MealPicks => Object.fromEntries(rows.map(row => [row.question, row.option]));

function menuFrom(stored: unknown): MealsMenu {
  if (!stored) return MEALS;
  const read = mealsMenuSchema.safeParse(stored);
  // Never a guess at another menu: what cannot be read is an error, not the first menu again.
  if (!read.success) { console.error("main-wam: mw_meal_vote.menu tidak terbaca", read.error.issues[0]); throw new ServiceError(503, "Menu makan belum dapat dimuat. Hubungi tim CoE."); }
  return read.data;
}

/** The vote's switch, closing time and menu; null before the migration. */
async function readVote(): Promise<Vote | null> {
  const { data, error } = await db().from("mw_meal_vote").select("active,closes_at,menu,menu_version").maybeSingle();
  if (!error) return data ? { active: data.active, closesAt: data.closes_at, menu: menuFrom(data.menu), version: data.menu_version } : null;
  if (!mwMissing(error)) return broken(error);
  const old = await db().from("mw_meal_vote").select("active,closes_at").maybeSingle();
  if (old.error) return mwMissing(old.error) ? null : broken(old.error);
  return old.data ? { active: old.data.active, closesAt: old.data.closes_at, menu: MEALS, version: null } : null;
}

/** What one person gets of the vote, from everything they have stored. */
function viewOf(vote: Vote, stored: MealPicks, now: Date): MealsView {
  const menu = shownMenu(vote.menu);
  return { closesAt: vote.closesAt, closed: choiceClosed(vote, now), menu, picks: knownPicks(menu, stored), again: chooseAgain(vote.menu, stored, tr) };
}

/** The vote as Beranda shows it, one read for all who ask within a few seconds (shared-read.ts); who saves reads it now. */
const shownVote = sharedRead(readVote);

/** Where the vote and "is this one of the peserta" are read from. */
type Ask = { read: () => Promise<Vote | null>; member: (id: string) => Promise<boolean> };
const NOW: Ask = { read: readVote, member: id => isPeserta(id) };
const SHOWN: Ask = { read: shownVote, member: id => isPesertaShown(id) };

type Mine = { vote: Vote; stored: MealPicks };
async function readMine(context: MainWamContext, { read, member }: Ask = NOW): Promise<Mine | null> {
  const vote = await read();
  if (!vote?.active || !(await testing(context) || await member(context.viewer.id))) return null;
  const { data, error } = await db().from("mw_meal_picks").select("question,option").eq("employee_id", context.viewer.id);
  if (error) return broken(error);
  return { vote, stored: picksFrom(data ?? []) };
}

/** The vote with my picks; null when it is hidden, not for me, or before the migration. */
export async function mealsForMe(context: MainWamContext, now = new Date(), ask = NOW): Promise<MealsView | null> {
  const mine = await readMine(context, ask);
  return mine && viewOf(mine.vote, mine.stored, now);
}

/** Beranda's card. Never fails Beranda: null on any error. */
export async function mealsForHome(context: MainWamContext, now = new Date()): Promise<MealsView | null> {
  try {
    const view = await mealsForMe(context, now, SHOWN);
    return view && mealsOnHome(view, now) ? view : null;
  } catch { return null; }
}

/** Saves one meal, all its questions at once (replacing what I chose there before), and answers the vote as it is now. */
export async function saveMeal(context: MainWamContext, input: MealSave, now = new Date()): Promise<MealsView> {
  const mine = await readMine(context);
  if (!mine) throw new ServiceError(404, say("id", "makan.err.off"));
  if (choiceClosed(mine.vote, now)) throw new ServiceError(409, say("id", "makan.err.closed"));
  const rows = mealRows(shownMenu(mine.vote.menu), input);
  if (!rows) throw new ServiceError(422, say("id", "makan.err.incomplete"));
  const { error } = await db().from("mw_meal_picks")
    .upsert(rows.map(row => ({ ...row, employee_id: context.viewer.id, picked_at: now.toISOString() })), { onConflict: "employee_id,question" });
  if (error) mwFail(error, MEALS_MIGRATION);
  return viewOf(mine.vote, { ...mine.stored, ...picksFrom(rows) }, now);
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

async function readPeserta() {
  const [ids, people] = await Promise.all([pesertaIds(), mainWamPeople()]);
  return ids.map(id => ({ id, name: people.get(id)?.fullName ?? "Tanpa nama", department: people.get(id)?.department.trim() ?? "" }));
}

export async function mealsBoard(settings: MainWamContext["settings"], now = new Date()): Promise<MealsBoard> {
  const [vote, trial] = await Promise.all([readVote(), testing({ settings })]);
  if (!vote) return { migrated: false, active: false, closesAt: now.toISOString(), closed: false, testing: trial, menu: [], version: 0, editable: false, chosen: {}, meals: [], people: [], outside: 0 };
  const [peserta, picks] = await Promise.all([readPeserta(), everyPick()]);
  return {
    migrated: true, active: vote.active, closesAt: vote.closesAt, closed: choiceClosed(vote, now), testing: trial,
    version: vote.version ?? 0, editable: vote.version !== null, ...mealsResult(vote.menu, peserta, picks, tr),
  };
}

const CHANGED = "Menu ini baru saja diubah orang lain. Muat ulang halaman, lalu ulangi perubahanmu.";

/**
 * One meal as Admin wants it. Nobody loses their answer without Admin knowing: when more people than `accept` would
 * have to choose again, nothing is saved and the answer names them. What was taken off stays in the menu with `gone`.
 */
export async function setMealMenu(settings: MainWamContext["settings"], input: MealMenuInput, now = new Date()): Promise<MealMenuAnswer> {
  const vote = await readVote();
  if (!vote || vote.version === null) throw mwWaiting(vote ? MEALS_MENU_MIGRATION : MEALS_MIGRATION);
  if (vote.version !== input.version) throw new ServiceError(409, CHANGED);
  const next = settleMenu(vote.menu, input.meal);
  if (!next || !mealsMenuSchema.safeParse(next).success) throw new ServiceError(422, "Menu belum bisa disimpan. Muat ulang halaman, lalu coba lagi.");
  const [peserta, picks] = await Promise.all([readPeserta(), everyPick()]);
  const affected = affectedBy(vote.menu, next, input.meal.id, peserta, picks, tr);
  if (affected.length > input.accept) return { saved: false, affected };
  // The version in the filter: of two changes at the same time only the first is written.
  const { data, error } = await db().from("mw_meal_vote").update({ menu: next, menu_version: vote.version + 1, updated_at: now.toISOString() }).eq("id", true).eq("menu_version", vote.version).select("menu_version");
  if (error) mwFail(error, MEALS_MENU_MIGRATION);
  if (!data?.length) throw new ServiceError(409, CHANGED);
  shownVote.clear();
  return { saved: true, board: await mealsBoard(settings, now) };
}

const BUCKET = "event-photos", FOLDER = "main-wam/makan";
/** Admin shrinks a photo in the browser first; the host refuses a request over 4.5 MB. */
export const MEAL_PHOTO_MAX_BYTES = 4 * 1024 * 1024;

/** Stores a photo for a dish, square and small, and answers its address; it shows once the menu with it is saved. */
export async function addMealPhoto(bytes: Uint8Array): Promise<{ image: string }> {
  if (!bytes.byteLength) throw new ServiceError(422, "Berkas kosong. Pilih foto lain.");
  if (bytes.byteLength > MEAL_PHOTO_MAX_BYTES) throw new ServiceError(413, "Ukuran foto paling besar 4 MB.");
  if (!sniffDrinkPhoto(bytes)) throw new ServiceError(415, "Format foto tidak dikenali. Pakai JPG, PNG, atau WebP.");
  const square = await squarePhoto(bytes);
  const path = `${FOLDER}/${randomUUID()}.webp`, storage = db().storage.from(BUCKET);
  const { error } = await storage.upload(path, square, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
  if (error) { console.error("main-wam: foto menu makan", error.message); throw new ServiceError(503, "Foto belum bisa disimpan. Coba lagi sebentar."); }
  return { image: storage.getPublicUrl(path).data.publicUrl };
}

/** Show or hide the vote, or change until when it is open (from now, at most 14 days ahead). */
export async function setMeals(settings: MainWamContext["settings"], input: MealsSettings, now = new Date()): Promise<MealsBoard> {
  const problem = input.closesAt === undefined ? null : closesAtProblem(input.closesAt, now, CHOICE_EDIT_MAX_DAYS);
  if (problem) throw new ServiceError(422, problem, { closesAt: [problem] });
  const { error } = await db().from("mw_meal_vote").update({
    ...(input.active === undefined ? {} : { active: input.active }), ...(input.closesAt === undefined ? {} : { closes_at: input.closesAt }), updated_at: now.toISOString(),
  }).eq("id", true);
  if (error) mwFail(error, MEALS_MIGRATION);
  shownVote.clear();
  return mealsBoard(settings, now);
}

/** One row per peserta, one column per meal. UTF-8 with BOM, comma, CRLF (as the repo's other exports). */
export async function mealsCsv(settings: MainWamContext["settings"], now = new Date()): Promise<{ filename: string; csv: string }> {
  const board = await mealsBoard(settings, now);
  const lines = [["Nama", "Departemen", ...board.meals.map(meal => `${meal.title} (${meal.place})`)],
    ...board.people.map(person => [person.name, person.department, ...person.picks.map((pick, index) => pick || (person.again[index] ? `Perlu memilih lagi (sebelumnya: ${person.again[index]})` : "Belum memilih"))])];
  return { filename: `menu-makan-${wibDate(now.toISOString())}.csv`, csv: `\uFEFF${lines.map(line => line.map(csvCell).join(",")).join("\r\n")}\r\n` };
}
