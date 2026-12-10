import "server-only";
import { cache } from "react";
import { createHash, randomInt } from "node:crypto";
import { callName } from "@/lib/pra-wam/call-name";
import { photoPath } from "@/lib/pra-wam/photo";
import {
  asTreeDemo, asTreeDraw, asTreeSetup, upgradeTreeSetup, drawSites, EMPTY_TREE, quotaProblems, siteOf, sitePools, PLATES, TREE_DEMO_KEY, TREE_DRAW_KEY, TREE_SETUP_KEY, TREE_SPIN_ROW, type TreeDemo,
  type DrawPerson, type Gender, type Plate, type TreeDraw, type TreeGuide, type TreeSetup,
} from "@/lib/pra-wam/tree-lighting";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { missionSessionsState, type SessionChoice } from "./mission-sessions";
import { currentForm } from "./questionnaire";
import type { Member } from "./session";

/*
 * Christmas Tree Lighting (3 Des 2026): the panitia's setup and the draw, two rows of pw_settings
 * (migration 202611120001, already there). Everyone active takes part except the categories and
 * business units left out (DW and TEE to begin with); the draw gives each a spot, men and women
 * mixed fairly. A person sees their own symbol, and once the spots are open, their spot and
 * the others there; the TV sees every spot and its people once open.
 */

const missing = (error: { code?: string; message?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "") || /pw_settings/.test(error.message ?? "");
const waiting = () => new ServiceError(503, "Christmas Tree Lighting menunggu tabel pw_settings (migrasi 202611120001).");

/*
 * A short shared memory for the reads every phone and the TV repeat (4 Des 2026: about 60 phones asking every few
 * seconds made each of them read the same rows). It is per server instance: a write here forgets it at once, another
 * instance is at most the time given behind. A failed read is not kept; two asks at once share one read.
 */
const remembered = new Map<string, { at: number; value: Promise<unknown> }>();
function remember<T>(key: string, ms: number, load: () => Promise<T>): Promise<T> {
  const held = remembered.get(key);
  if (held && Date.now() - held.at < ms) return held.value as Promise<T>;
  const value = load();
  remembered.set(key, { at: Date.now(), value });
  value.catch(() => { if (remembered.get(key)?.value === value) remembered.delete(key); });
  return value;
}
/** Forgets what was remembered (after a write, and in tests). */
export function forgetTree() { remembered.clear(); }
const TREE_MEMORY_MS = 2000, SPIN_MEMORY_MS = 3000, PEOPLE_MEMORY_MS = 30_000;

type Row = { key: string; value: unknown; updated_at: string | null };
async function readRows(): Promise<Map<string, Row> | null> {
  const { data, error } = await createPrivilegedClient().from("pw_settings").select("key,value,updated_at").in("key", [TREE_SETUP_KEY, TREE_DRAW_KEY, TREE_DEMO_KEY]);
  if (error) { if (missing(error)) return null; databaseError(error); }
  return new Map(((data ?? []) as Row[]).map(row => [row.key, row]));
}
type TreeState = { setup: TreeSetup; draw: TreeDraw | null; demo: TreeDemo | null; migrated: boolean; raw: { setup: unknown; draw: unknown } };
const readTreeNow = async (): Promise<TreeState> => {
  const rows = await readRows();
  if (!rows) return { setup: EMPTY_TREE, draw: null, demo: null, migrated: false, raw: { setup: null, draw: null } };
  const setup = rows.get(TREE_SETUP_KEY)?.value ?? null, draw = rows.get(TREE_DRAW_KEY)?.value ?? null;
  // An old setup is brought up to date by itself while nobody is drawn yet (see upgradeTreeSetup); Acak kelompok or Simpan then keeps it.
  const drawn = asTreeDraw(draw);
  return { setup: drawn ? asTreeSetup(setup) : upgradeTreeSetup(asTreeSetup(setup)), draw: drawn, demo: asTreeDemo(rows.get(TREE_DEMO_KEY)?.value), migrated: true, raw: { setup, draw } };
};
const readTree = cache((): Promise<TreeState> => remember("tree", TREE_MEMORY_MS, readTreeNow));
/** For the panitia's actions: what is stored right now, never what was remembered. */
const freshTree = (): Promise<TreeState> => { forgetTree(); return readTree(); };

/**
 * A person's spin row: "pohon_p_" (a demo's: "pohon_d_") and the first 32 hex characters of their
 * id's SHA-256 (pw_settings keys are short).
 */
export const spinKey = (employeeId: string, demo = false) => `pohon_${demo ? "d" : "p"}_${createHash("sha256").update(employeeId).digest("hex").slice(0, 32)}`;

/** Who in this draw has spun the wheel, with when (a spin from an earlier draw does not count). */
const spinners = (draw: TreeDraw | null): Promise<Map<string, string>> => (draw ? remember(`spin:${draw.trial ? "d" : "p"}:${draw.drawnAt}`, SPIN_MEMORY_MS, () => spinnersNow(draw)) : Promise.resolve(new Map()));
async function spinnersNow(draw: TreeDraw): Promise<Map<string, string>> {
  const demo = !!draw.trial;
  const { data, error } = await createPrivilegedClient().from("pw_settings").select("key,value").like("key", demo ? "pohon_d_%" : "pohon_p_%").limit(3000);
  if (error) { if (missing(error)) return new Map(); databaseError(error); }
  const rows = new Map(((data ?? []) as { key: string; value: unknown }[]).filter(row => TREE_SPIN_ROW.test(row.key)).map(row => [row.key, row.value]));
  const done = new Map<string, string>();
  for (const id of Object.keys(draw.spotOf)) {
    const value = rows.get(spinKey(id, demo)) as { drawnAt?: unknown; at?: unknown } | undefined;
    if (value && value.drawnAt === draw.drawnAt) done.set(id, typeof value.at === "string" ? value.at : "");
  }
  return done;
}

async function write(key: string, value: unknown) {
  forgetTree();
  const { error } = await createPrivilegedClient().from("pw_settings").upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) { if (missing(error)) throw waiting(); databaseError(error); }
}
/** Deletes one row, or every row matching a "%" pattern. */
async function remove(key: string) {
  forgetTree();
  const { error } = await createPrivilegedClient().from("pw_settings").delete().eq("key", key);
  if (error) databaseError(error);
}
async function removeLike(pattern: string) {
  forgetTree();
  const { error } = await createPrivilegedClient().from("pw_settings").delete().like("key", pattern);
  if (error) databaseError(error);
}
const demoRunning = () => new ServiceError(409, "Demo sedang berjalan. Tekan Kembalikan dulu.");

/* ---- People: who can take part, their gender, name and picture ---- */

export type TreePerson = DrawPerson & { name: string; fullName: string; photo: string | null; figure: string | null };

/** Every active employee with what the draw needs, their call name, photo and kartu tokoh figure. */
const people = (): Promise<TreePerson[]> => remember("people", PEOPLE_MEMORY_MS, peopleNow);
/** For the panitia (who may take part, the draw): the list as it is stored right now. */
const freshPeople = (): Promise<TreePerson[]> => { forgetTree(); return people(); };
/** Every active employee by id, for the groups of Kelompok sesi (10 Dec 2026). */
export const peopleById = async (): Promise<Map<string, TreePerson>> => new Map((await people()).map(person => [person.id, person]));
async function peopleNow(): Promise<TreePerson[]> {
  const client = createPrivilegedClient();
  const [employees, accounts, figures] = await Promise.all([
    client.from("employees").select("id,full_name,nickname,gender,category,business_unit,active").eq("active", true).limit(3000),
    client.from("pw_accounts").select("employee_id,photo_key,photo_updated_at").limit(3000).then(result => (result.error ? { data: [] } : result)),
    figureKeys().catch(() => new Map<string, string>()),
  ]);
  if (employees.error) databaseError(employees.error);
  const photos = new Map(((accounts.data ?? []) as { employee_id: string; photo_key: string | null; photo_updated_at: string | null }[])
    .map(row => [row.employee_id, photoPath({ id: row.employee_id, photoKey: row.photo_key, photoUpdatedAt: row.photo_updated_at })]));
  return ((employees.data ?? []) as { id: string; full_name: string; nickname: string | null; gender: string; category: string; business_unit: string | null }[]).map(row => ({
    id: row.id, name: callName({ fullName: row.full_name, nickname: row.nickname }), fullName: row.full_name.trim(),
    gender: (row.gender === "L" || row.gender === "P" ? row.gender : "") as Gender,
    category: row.category, units: row.business_unit ? [row.business_unit] : [],
    photo: photos.get(row.id) ?? null, figure: figures.get(row.id) ?? null,
  }));
}

/** Each person's kartu tokoh figure, as its public picture (/figur/<key>.webp); empty before the cards. */
async function figureKeys(): Promise<Map<string, string>> {
  const form = await currentForm();
  if (!form) return new Map();
  const client = createPrivilegedClient();
  const [cards, figures] = await Promise.all([
    client.from("cq_person_cards").select("employee_id,figure_id").eq("form_id", form.id).limit(3000),
    client.from("cq_figures").select("id,key").eq("form_id", form.id).limit(500),
  ]);
  if (cards.error || figures.error) return new Map();
  const keyOf = new Map(((figures.data ?? []) as { id: string; key: string }[]).map(row => [row.id, row.key]));
  const map = new Map<string, string>();
  for (const row of (cards.data ?? []) as { employee_id: string; figure_id: string | null }[]) {
    const key = row.figure_id ? keyOf.get(row.figure_id) : undefined;
    if (key && /^[a-z0-9-]+$/.test(key)) map.set(row.employee_id, `/figur/${key}.webp`);
  }
  return map;
}

/* ---- Admin Pra WAM → Christmas Tree Lighting ---- */

export type SpotStat = { spotId: string; size: number; men: number; women: number; unknown: number; spun: number };
export type TreeAdminState = {
  setup: TreeSetup; migrated: boolean; drawnAt: string | null;
  /** Who would take part now, and how many are left out. */
  pool: { total: number; men: number; women: number; unknown: number; excluded: number };
  /** Per spot after the draw (people who have since left are not counted). */
  stats: SpotStat[];
  /** Kantor Bali: who is drawn over the Bali spots only (Takshaka, plus anyone added by name). */
  bali: { total: number; names: string[]; spots: number };
  /** Every active employee, to add someone to Kantor Bali by name. */
  staff: { id: string; name: string; unit: string; fullName?: string }[];
  /** People in the draw whose spot was removed afterwards: draw again. */
  stale: boolean;
  /** Business units and categories seen in Data karyawan, to pick from. */
  units: string[]; categories: string[];
  sessions: SessionChoice[];
  /** A demo is running (since when, who is in it); everything before it comes back with "Kembalikan". */
  demo: { startedAt: string; names: string[] } | null;
  /** Everyone who may take part (by name), to pick people for a demo. */
  people: { id: string; name: string }[];
};

export async function treeAdminState(): Promise<TreeAdminState> {
  const [{ setup, draw, demo, migrated }, everyone, sessions] = await Promise.all([freshTree(), freshPeople(), missionSessionsState().catch(() => ({ choices: [] as SessionChoice[] }))]);
  const spun = await spinners(draw);
  const pools = sitePools(everyone, setup.rules);
  const pool = pools.jogja;
  const byId = new Map(everyone.map(person => [person.id, person]));
  const spotIds = new Set(setup.spots.map(spot => spot.id));
  const stats = setup.spots.map(spot => {
    const members = Object.entries(draw?.spotOf ?? {}).filter(([, id]) => id === spot.id).map(([id]) => byId.get(id)).filter((person): person is TreePerson => !!person);
    return { spotId: spot.id, size: members.length, men: members.filter(person => person.gender === "L").length, women: members.filter(person => person.gender === "P").length, unknown: members.filter(person => person.gender === "").length, spun: members.filter(person => spun.has(person.id)).length };
  });
  return {
    setup, migrated, drawnAt: draw?.drawnAt ?? null,
    pool: { total: pool.length, men: pool.filter(person => person.gender === "L").length, women: pool.filter(person => person.gender === "P").length, unknown: pool.filter(person => person.gender === "").length, excluded: everyone.length - pool.length - pools.bali.length },
    bali: { total: pools.bali.length, names: pools.bali.map(person => person.name).sort((a, b) => a.localeCompare(b, "id")), spots: setup.spots.filter(spot => siteOf(spot) === "bali").length },
    staff: everyone.map(person => ({ id: person.id, name: person.name, unit: person.units?.[0] ?? "", fullName: person.fullName })).sort((a, b) => a.name.localeCompare(b.name, "id")),
    stats, stale: !!draw && Object.values(draw.spotOf).some(id => !spotIds.has(id)),
    units: [...new Set(everyone.flatMap(person => person.units ?? []))].sort(),
    categories: [...new Set(everyone.map(person => person.category ?? "").filter(Boolean))].sort(),
    sessions: sessions.choices,
    demo: demo ? { startedAt: demo.startedAt, names: demo.ids.map(id => byId.get(id)?.name ?? "").filter(Boolean) } : null,
    people: [...pool, ...pools.bali].map(person => ({ id: person.id, name: person.name })).sort((a, b) => a.name.localeCompare(b.name, "id")),
  };
}

/** The panitia's setup (already checked by treeSetupSchema); whether the spots are open is kept. */
export async function saveTreeSetup(input: Pick<TreeSetup, "sessionIds" | "spots" | "rules"> & { guide?: TreeGuide; showCount?: boolean }): Promise<void> {
  const { setup, demo } = await freshTree();
  if (demo) throw demoRunning();
  // The capacity of an office's spots may not be more than the people taking part there.
  const pools = sitePools(await freshPeople(), input.rules);
  const problems = quotaProblems(input.spots, { jogja: pools.jogja.length, bali: pools.bali.length });
  if (problems.length) throw new ServiceError(400, problems.join(" "));
  await write(TREE_SETUP_KEY, { ...input, guide: input.guide ?? setup.guide, showCount: input.showCount ?? setup.showCount, revealed: setup.revealed, revealedAt: setup.revealedAt });
}

/** A new draw over everyone taking part now; the spots close again until the panitia open them. */
export async function drawTree(): Promise<void> {
  if ((await freshTree()).demo) throw demoRunning();
  await newDraw();
}

/** The draw itself; with `only` (the demo): over those people alone, so nobody else sees the wheel or the card. */
async function newDraw(only?: string[]): Promise<void> {
  const [{ setup }, everyone] = await Promise.all([freshTree(), freshPeople()]);
  if (setup.spots.length < 2) throw new ServiceError(409, "Tambah paling sedikit 2 lokasi dulu.");
  const chosen = only ? new Set(only) : null;
  const seed = randomInt(1, 2 ** 31 - 1);
  // Each office over its own spots: Bali people never land in Yogyakarta, nor the other way round.
  const spotOf = drawSites(everyone.filter(person => !chosen || chosen.has(person.id)), setup.spots, setup.rules, seed);
  if (!Object.keys(spotOf).length) throw new ServiceError(409, chosen ? "Pilih orang untuk demo dulu." : "Tidak ada peserta yang bisa diacak.");
  await write(TREE_DRAW_KEY, { seed, drawnAt: new Date().toISOString(), spotOf, ...(chosen ? { trial: true } : {}) });
  await write(TREE_SETUP_KEY, { ...setup, revealed: false, revealedAt: null });
}

/**
 * Empties the results (after a trial): the draw, every spin and the announcement go; the spots,
 * sessions and who takes part stay. Until the next draw nobody sees the wheel or the session's card.
 */
export async function resetTree(): Promise<void> {
  const { setup, demo } = await freshTree();
  if (demo) throw demoRunning();
  await Promise.all([remove(TREE_DRAW_KEY), removeLike("pohon_p_%")]);
  await write(TREE_SETUP_KEY, { ...setup, showCount: false, revealed: false, revealedAt: null });
}

/**
 * Starts a demo over the chosen people: what is there now (the draw, the announcement, the setup)
 * is kept aside first, then only those people are drawn. Nobody else sees the wheel or the card.
 * Real spins stay untouched (a demo's spins are kept apart).
 */
export async function startDemo(ids: string[]): Promise<void> {
  const { demo, raw, setup } = await freshTree();
  if (demo) throw demoRunning();
  if (setup.spots.length < 2) throw new ServiceError(409, "Tambah paling sedikit 2 lokasi dulu.");
  await write(TREE_DEMO_KEY, { startedAt: new Date().toISOString(), ids, before: raw });
  try {
    await newDraw(ids);
  } catch (problem) {
    await remove(TREE_DEMO_KEY);
    throw problem;
  }
}

/** Ends the demo: its draw and spins go, and the draw, announcement and setup from before it come back. */
export async function endDemo(): Promise<void> {
  const { demo } = await freshTree();
  if (!demo) throw new ServiceError(409, "Tidak ada demo yang berjalan.");
  await Promise.all([
    demo.before.setup ? write(TREE_SETUP_KEY, demo.before.setup) : remove(TREE_SETUP_KEY),
    demo.before.draw ? write(TREE_DRAW_KEY, demo.before.draw) : remove(TREE_DRAW_KEY),
    removeLike("pohon_d_%"),
  ]);
  await remove(TREE_DEMO_KEY);
}

/** Opens (or closes) the spots: phones and the TV show them within a few seconds. */
export async function revealTree(open: boolean): Promise<void> {
  const { setup, draw } = await freshTree();
  if (open && !draw) throw new ServiceError(409, "Acak kelompok dulu sebelum membuka lokasi.");
  await write(TREE_SETUP_KEY, { ...setup, revealed: open, revealedAt: open ? new Date().toISOString() : null });
}

/** Whether the TV shows how many have spun ("6 dari 10 sudah memutar") before the announcement. */
export async function setTreeShowCount(on: boolean): Promise<void> {
  const { setup } = await freshTree();
  await write(TREE_SETUP_KEY, { ...setup, showCount: on });
}

/* ---- The sessions that open the wheel ---- */

/** The sessions set to open the wheel. */
export const treeSessionIds = async (): Promise<string[]> => (await readTree().catch(() => ({ setup: EMPTY_TREE }))).setup.sessionIds;

/** Of these sessions, the ones that open the wheel for this person (someone in the draw). */
export async function treeSessionsFor(member: Pick<Member, "id">, sessionIds: (string | null | undefined)[]): Promise<Set<string>> {
  const { setup, draw } = await readTree().catch(() => ({ setup: EMPTY_TREE, draw: null }));
  const hit = sessionIds.filter((id): id is string => !!id && setup.sessionIds.includes(id));
  return hit.length && draw?.spotOf[member.id] ? new Set(hit) : new Set();
}

/* ---- What a person and the TV see ---- */

export type TreePlateView = { plate: Plate; spot: string | null };
/** `key`: a short stable key (not the id) so the TV keeps each avatar in place between refreshes. */
export type TreeMemberView = { name: string; image: string | null; key?: string };
/** `spun`: this person already spun the wheel for this draw (on any device): the wheel rests on their symbol. */
/** `revealed`: the spot is open for this person (they spun, or the panitia opened the spots). `guide`: what to do and avoid while decorating, sent with it (null before). */
export type MyTree = { plates: TreePlateView[]; mine: number; revealed: boolean; team: TreeMemberView[]; guide: TreeGuide | null; drawnAt: string; spun: boolean };

/** The plates in order (the spots' symbols), with the spot names only once open (for this person: the panitia opened them, or they spun). */
const platesOf = (setup: TreeSetup, open = setup.revealed) => setup.spots.map((spot, index) => ({ plate: PLATES[index], spot: open ? spot.name : null }));

/** The plates a person's wheel holds: only their own office's spots (Bali people spin over the Bali ones). */
const sitePlates = (setup: TreeSetup, spotId: string, open: boolean) => {
  const site = siteOf(setup.spots.find(spot => spot.id === spotId) ?? {});
  const all = platesOf(setup, open);
  const ids = setup.spots.map((spot, index) => ({ spot, index })).filter(({ spot }) => siteOf(spot) === site);
  return { plates: ids.map(({ index }) => all[index]), mine: ids.findIndex(({ spot }) => spot.id === spotId) };
};

/** This person's wheel: their symbol, and once open, their spot and the others there. Null when they are not in the draw. */
export async function myTree(member: Pick<Member, "id">): Promise<MyTree | null> {
  const { setup, draw } = await readTree();
  const spotId = draw?.spotOf[member.id];
  if (!draw || !spotId) return null;
  // Whoever has spun sees their group and the do and don't at once (4 Des 2026), but the names of the spots
  // (the places) stay shut for everyone until the panitia press "Selesai memutar".
  const spun = (await spinners(draw)).has(member.id);
  const open = setup.revealed || spun;
  const { plates, mine } = sitePlates(setup, spotId, setup.revealed);
  if (mine < 0) return null;
  let team: TreeMemberView[] = [];
  if (open) {
    const everyone = new Map((await people()).map(person => [person.id, person]));
    team = Object.entries(draw.spotOf).filter(([id, spot]) => spot === spotId && id !== member.id)
      .map(([id]) => everyone.get(id)).filter((person): person is TreePerson => !!person)
      .map(person => ({ name: person.name, image: person.photo ?? person.figure })).sort((a, b) => a.name.localeCompare(b.name, "id"));
  }
  return { plates, mine, revealed: open, team, guide: open ? setup.guide : null, drawnAt: draw.drawnAt, spun };
}

/** Records that this person spun the wheel (once per draw); later spins change nothing. */
export async function recordSpin(member: Pick<Member, "id">): Promise<void> {
  const { draw } = await readTree();
  if (!draw?.spotOf[member.id]) throw new ServiceError(403, "Kamu tidak ikut Christmas Tree Lighting.");
  // Read now, not from memory: a spin is kept once, so a later one cannot move the person to the end of the TV.
  if ((await spinnersNow(draw)).has(member.id)) return;
  await write(spinKey(member.id, !!draw.trial), { drawnAt: draw.drawnAt, at: new Date().toISOString() });
}

/**
 * `spun`: how many of the plate's people have spun (sent only when the panitia show the count, or
 * after the announcement); `members`: after the announcement, the people who spun.
 */
export type TreeBoardView = { plates: (TreePlateView & { size: number; spun: number | null; members: TreeMemberView[] })[]; revealed: boolean; showCount: boolean };

/**
 * The TV (no sign-in, its address): every spot with its size; once open, each spot's name and
 * people, photos through the TV's own address (`photoUrl`), else the kartu tokoh figure.
 */
export async function treeBoard(photoUrl: (employeeId: string) => string): Promise<TreeBoardView> {
  const { setup, draw } = await readTree();
  // 4 Des 2026: live. Whoever spins appears on the TV at once, in their symbol's card; the names of the
  // spots (the places) open only with "Selesai memutar".
  const [everyone, spun] = await Promise.all([
    draw ? people().then(list => new Map(list.map(person => [person.id, person]))) : Promise.resolve(new Map<string, TreePerson>()),
    spinners(draw),
  ]);
  return {
    revealed: setup.revealed, showCount: setup.showCount,
    plates: platesOf(setup).map((item, index) => {
      const ids = Object.entries(draw?.spotOf ?? {}).filter(([, spot]) => spot === setup.spots[index].id).map(([id]) => id);
      // The people who spun, in the order they spun (a new one joins at the end, so the others stay put);
      // once the places are open, everyone of the group follows, the ones who have not spun by name.
      const shown = setup.revealed ? ids : ids.filter(id => spun.has(id));
      const members = shown.sort((a, b) => Number(spun.has(b)) - Number(spun.has(a)) || (spun.get(a) ?? "").localeCompare(spun.get(b) ?? "") || (everyone.get(a)?.name ?? a).localeCompare(everyone.get(b)?.name ?? b, "id"))
        .map(id => everyone.get(id)).filter((person): person is TreePerson => !!person)
        .map(person => ({ name: person.name, image: person.photo ? photoUrl(person.id) : person.figure, key: spinKey(person.id).slice(8, 20) }));
      return { ...item, size: ids.length, spun: setup.revealed || setup.showCount || members.length ? ids.filter(id => spun.has(id)).length : null, members };
    }),
  };
}

/** Whether a photo may be shown on the TV: only people in the draw who have spun (all of them once the spots are open). */
export async function treePhotoAllowed(employeeId: string): Promise<boolean> {
  const { setup, draw } = await readTree();
  if (!draw?.spotOf[employeeId]) return false;
  return setup.revealed || (await spinners(draw)).has(employeeId);
}
