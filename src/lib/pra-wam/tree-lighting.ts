import { z } from "zod";
/*
 * Christmas Tree Lighting (prototype, 3 Des 2026): everyone opens the session and spins a wheel of
 * Christmas symbols (Kue Jahe, Permen Tongkat, Lonceng, Pohon Natal…). The wheel looks like a draw,
 * but where it stops was decided beforehand: each symbol (and its colour) is a decoration spot, and
 * the panitia's draw put each person on one. ("Plate" in the code: one symbol with its colour.)
 * Every spot gets a fair mix of men and women. DW (category) and
 * Takshaka (business unit TEE) are left out unless the panitia change that.
 */

export type CookieKind = "jahe" | "mahkota" | "hadiah" | "pohon" | "tongkat" | "salju" | "lonceng" | "kaus" | "bunga" | "boneka";
/** Deep ornament tones (3 Des 2026: not candy colours). `ink`: the colour that reads on the plate (ivory, or near black on gold and silver). */
export type Plate = { cookie: CookieKind; name: string; color: string; colorName: string; ink: string };

/**
 * The symbols, each with a colour of its own, in the order spots get them (the first spot gets the
 * first symbol, and so on).
 */
export const PLATES: Plate[] = [
  { cookie: "jahe", name: "Kue Jahe", color: "#9a5a2e", colorName: "tembaga", ink: "#f6ead2" },
  { cookie: "tongkat", name: "Permen Tongkat", color: "#8a2233", colorName: "merah marun", ink: "#f6ead2" },
  { cookie: "boneka", name: "Manusia Salju", color: "#8796a8", colorName: "perak", ink: "#141b24" },
  { cookie: "salju", name: "Kepingan Salju", color: "#2a4c78", colorName: "biru safir", ink: "#f6ead2" },
  { cookie: "pohon", name: "Pohon Natal", color: "#245a40", colorName: "hijau pinus", ink: "#f6ead2" },
  { cookie: "lonceng", name: "Lonceng", color: "#b38b3f", colorName: "emas", ink: "#1d1407" },
  { cookie: "kaus", name: "Kaus Kaki", color: "#5c3b70", colorName: "ungu plum", ink: "#f6ead2" },
  // 4 Des 2026: the eighth and ninth belong to the two rooms of the top (Ruang CEO: the crown, Ruang MD: the gift),
  // so each has a symbol of its own. The tenth is the flower (it was the wreath, Karangan Bunga), for a spot added later.
  { cookie: "mahkota", name: "Mahkota", color: "#62702f", colorName: "zaitun", ink: "#f6ead2" },
  { cookie: "hadiah", name: "Hadiah", color: "#1f5c58", colorName: "hijau cemara", ink: "#f6ead2" },
  { cookie: "bunga", name: "Bunga", color: "#a63d68", colorName: "mawar tua", ink: "#f6ead2" },
];
export const MAX_SPOTS = PLATES.length;

/** A decoration spot, set by the panitia: where it is and how many it holds. */
/**
 * Two offices draw apart (3 Des 2026): Takshaka in Bali has its own spots, and its people only get
 * those, never one in Yogyakarta (and the other way round).
 */
export type Site = "jogja" | "bali";
export const SITE_LABEL: Record<Site, string> = { jogja: "Kantor Yogyakarta", bali: "Kantor Bali" };
export const SITE_NAME: Record<Site, string> = { jogja: "Yogyakarta", bali: "Bali" };
export type Spot = { id: string; name: string; capacity: number; site?: Site };
export const siteOf = (spot: Pick<Spot, "site">): Site => spot.site ?? "jogja";
export type Gender = "L" | "P" | "";
export type DrawPerson = { id: string; gender: Gender; category?: string; units?: string[] };
/**
 * Who takes part. Yogyakarta: everyone active but the categories and units left out. Bali: everyone
 * in `baliUnits` (any category, DW too) and the people in `baliIds` (someone in Bali whose unit is
 * not set as such); they are never in the Yogyakarta draw.
 */
export type DrawRules = { excludeCategories: string[]; excludeUnits: string[]; baliUnits: string[]; baliIds: string[] };
export const DEFAULT_RULES: DrawRules = { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: ["TEE"], baliIds: [] };

/** Everyone taking part, by office. */
export function sitePools<T extends DrawPerson>(people: T[], rules: DrawRules = DEFAULT_RULES): Record<Site, T[]> {
  const units = new Set((rules.baliUnits ?? []).map(item => item.toUpperCase()));
  const ids = new Set(rules.baliIds ?? []);
  const inBali = (person: T) => ids.has(person.id) || (person.units ?? []).some(unit => units.has(unit.toUpperCase()));
  return { bali: people.filter(inBali), jogja: drawPool(people.filter(person => !inBali(person)), rules) };
}

/** Who takes part: everyone active except the categories and business units left out. */
export function drawPool<T extends DrawPerson>(people: T[], rules: DrawRules = DEFAULT_RULES): T[] {
  const categories = new Set(rules.excludeCategories.map(item => item.toLowerCase()));
  const units = new Set(rules.excludeUnits.map(item => item.toUpperCase()));
  return people.filter(person => !categories.has((person.category ?? "").toLowerCase()) && !(person.units ?? []).some(unit => units.has(unit.toUpperCase())));
}

/** A small seeded generator, so a draw can be repeated exactly from its seed. */
function random(seed: number) {
  let state = seed >>> 0 || 1;
  return () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle<T>(items: T[], next: () => number): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) { const j = Math.floor(next() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

/** `total` people over `count` spots as evenly as whole numbers allow; the first spots take the extra ones (61 over 6: 11, 10, 10, 10, 10, 10). */
export function splitEvenly(total: number, count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(Math.max(0, total) / count), extra = Math.max(0, total) % count;
  return Array.from({ length: count }, (_, index) => Math.max(1, base + (index < extra ? 1 : 0)));
}

/** What an office's spots hold against the people taking part there: `left` is negative when there is too much. */
export function quotaOf(spots: Spot[], site: Site, total: number): { used: number; left: number } {
  const used = spots.filter(spot => siteOf(spot) === site).reduce((sum, spot) => sum + Math.max(0, spot.capacity), 0);
  return { used, left: total - used };
}

/** The capacity over the number of people, per office (nothing to say where nobody takes part yet). */
export function quotaProblems(spots: Spot[], totals: Record<Site, number>): string[] {
  return (["jogja", "bali"] as Site[]).flatMap(site => {
    if (!totals[site]) return [];
    const { used, left } = quotaOf(spots, site, totals[site]);
    return left < 0 ? [`Kapasitas lokasi ${SITE_NAME[site]} berjumlah ${used}, melebihi ${totals[site]} peserta. Kurangi ${-left}.`] : [];
  });
}

/** Whole sizes that add up to `total`, in proportion to each spot's capacity (largest remainder). */
export function spotSizes(spots: Spot[], total: number): number[] {
  const capacity = spots.reduce((sum, spot) => sum + Math.max(0, spot.capacity), 0);
  if (!spots.length) return [];
  if (capacity <= 0) return spots.map((_, index) => Math.floor(total / spots.length) + (index < total % spots.length ? 1 : 0));
  const exact = spots.map(spot => (Math.max(0, spot.capacity) / capacity) * total);
  const sizes = exact.map(Math.floor);
  let left = total - sizes.reduce((sum, size) => sum + size, 0);
  const order = exact.map((value, index) => ({ index, rest: value - Math.floor(value) })).sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order) { if (left <= 0) break; sizes[index] += 1; left -= 1; }
  return sizes;
}

export type DrawResult = { spotOf: Record<string, string>; stats: { spotId: string; size: number; men: number; women: number; unknown: number }[] };

/**
 * The draw: shuffle with the seed, size each spot by its capacity, then deal men and women in turn
 * so every spot gets a fair mix. People whose gender is not set fill whatever is left.
 */
export function drawGroups(people: DrawPerson[], spots: Spot[], seed: number): DrawResult {
  const next = random(seed);
  const pile = { L: shuffle(people.filter(person => person.gender === "L"), next), P: shuffle(people.filter(person => person.gender === "P"), next), "": shuffle(people.filter(person => person.gender === ""), next) };
  const sizes = spotSizes(spots, people.length);
  const members: DrawPerson[][] = spots.map(() => []);
  const take = (kind: Gender) => pile[kind].shift();
  // Deal men and women in turn, in proportion to what is left.
  const all = spots.map((spot, index) => index);
  const remaining = () => pile.L.length + pile.P.length + pile[""].length;
  while (remaining() > 0 && all.some(index => members[index].length < sizes[index])) {
    for (const index of all) {
      if (members[index].length >= sizes[index]) continue;
      const menNow = members[index].filter(person => person.gender === "L").length;
      const share = pile.L.length / Math.max(1, pile.L.length + pile.P.length);
      const wantMan = menNow < Math.round((members[index].length + 1) * share);
      const person = (wantMan ? take("L") ?? take("P") : take("P") ?? take("L")) ?? take("");
      if (person) members[index].push(person);
    }
  }
  // Anyone still left (spots smaller than the people): the spots with the fewest.
  for (const kind of ["L", "P", ""] as Gender[]) while (pile[kind].length) { const smallest = members.reduce((best, list, index) => (list.length < members[best].length ? index : best), 0); members[smallest].push(take(kind)!); }
  const spotOf: Record<string, string> = {};
  members.forEach((list, index) => list.forEach(person => { spotOf[person.id] = spots[index].id; }));
  return {
    spotOf,
    stats: spots.map((spot, index) => ({ spotId: spot.id, size: members[index].length, men: members[index].filter(person => person.gender === "L").length, women: members[index].filter(person => person.gender === "P").length, unknown: members[index].filter(person => person.gender === "").length })),
  };
}

/** The draw over both offices: each office's people over its own spots only (anyone whose office has no spot is left out). */
export function drawSites(people: DrawPerson[], spots: Spot[], rules: DrawRules, seed: number): Record<string, string> {
  const pools = sitePools(people, rules);
  const spotOf: Record<string, string> = {};
  (["jogja", "bali"] as Site[]).forEach((site, index) => {
    const own = spots.filter(spot => siteOf(spot) === site);
    if (!own.length || !pools[site].length) return;
    Object.assign(spotOf, drawGroups(pools[site], own, seed + index).spotOf);
  });
  return spotOf;
}

/**
 * Where the wheel stops for one plate: the turn (degrees, clockwise) that brings the plate's
 * middle under the pointer at the top, after a few full turns.
 */
export function stopAngle(plateIndex: number, plates: number, turns = 6, nudge = 0): number {
  const slice = 360 / plates;
  return turns * 360 + (360 - (plateIndex * slice + slice / 2)) + nudge * slice * 0.3;
}

/**
 * The TV's card width (in --u, 1 % of the screen's shorter side) so every group fits one landscape
 * screen without scrolling: the largest group's cards, in rows, under each plate's heading.
 */
export function boardCardSize(groups: number, largest: number, wide = 177.8): { cols: number; card: number } {
  // Nine cards (five in Yogyakarta, two in Bali, Ruang CEO and Ruang MD) sit best as 3 by 3 on a wide screen, not 4 + 4 + 1.
  const cols = groups === 9 ? 3 : Math.min(4, Math.max(1, Math.ceil(groups / 2)));
  const rows = Math.max(1, Math.ceil(groups / cols));
  const panelWidth = (wide - 10 - (cols - 1) * 2.4) / cols - 4;
  const panelHeight = (100 - 10 - 12 - (rows - 1) * 2.4) / rows - 10 - 4;
  for (let card = 10; card >= 3.5; card -= 0.25) {
    const perRow = Math.max(1, Math.floor((panelWidth + 1.2) / (card + 1.2)));
    const lines = Math.ceil(Math.max(1, largest) / perRow);
    if (lines * (card * 4 / 3 + 3 + 1.2) <= panelHeight) return { cols, card };
  }
  return { cols, card: 3.5 };
}

/**
 * How a group's people sit in a card's box of `width` × `height` px as list tiles (a round avatar and
 * the name beside it, one tile a row): 1 to 3 columns, filled top to bottom. The layout whose text comes
 * out largest wins (limited by the row's height and by the room the longest name needs); a tile is
 * never taller than twice its text. Measured on the TV itself, so every card uses the same layout.
 */
export function fitTiles(count: number, width: number, height: number, gap: number, longest: number): { cols: number; row: number; font: number } {
  let best = { cols: 1, row: 20, font: 8 };
  for (let cols = 1; cols <= 3; cols += 1) {
    const rows = Math.ceil(Math.max(1, count) / cols);
    const rowByHeight = (height - (rows - 1) * gap) / rows;
    const column = (width - (cols - 1) * gap) / cols;
    const fontByRow = rowByHeight * 0.44;
    const fontByWidth = (column - rowByHeight * 0.8 - gap * 3) / (Math.max(4, longest) * 0.56);
    const font = Math.min(fontByRow, fontByWidth);
    if (font > best.font + 0.5) best = { cols, row: Math.min(rowByHeight, font * 2.3), font };
  }
  return { ...best, font: Math.max(8, best.font) };
}

/* ---- Storage (Admin Pra WAM → Christmas Tree Lighting): two rows of pw_settings, no migration ---- */

export const TREE_SETUP_KEY = "pohon_setup";
export const TREE_DRAW_KEY = "pohon_hasil";
/** One row per person who spun the wheel: "pohon_p_" and 32 hex characters (see spinKey on the server). */
export const TREE_SPIN_ROW = /^pohon_[pd]_[0-9a-f]{32}$/;
/**
 * A demo before the event (3 Des 2026): what was there before it (to put back with "Kembalikan"),
 * when it started and who is in it. Its spins are kept apart ("pohon_d_"), so real spins stay.
 */
export const TREE_DEMO_KEY = "pohon_demo";
export type TreeDemo = { startedAt: string; ids: string[]; before: { setup: unknown; draw: unknown } };
export function asTreeDemo(value: unknown): TreeDemo | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.startedAt !== "string" || !Array.isArray(raw.ids) || !raw.before || typeof raw.before !== "object") return null;
  const before = raw.before as Record<string, unknown>;
  return { startedAt: raw.startedAt, ids: raw.ids.filter((id): id is string => typeof id === "string"), before: { setup: before.setup ?? null, draw: before.draw ?? null } };
}

/** The panitia's setup: the sessions that open the wheel, the spots, who is left out, and whether the spots are open. */
/** `showCount`: the TV shows "6 dari 10 sudah memutar" on each symbol before the announcement (no names). */
export type TreeSetup = { sessionIds: string[]; spots: Spot[]; rules: DrawRules; guide: TreeGuide; showCount: boolean; revealed: boolean; revealedAt: string | null };
/**
 * What to do and avoid while decorating (4 Des 2026), shown on the phone once the spots are open.
 * The panitia's own list is the default; they can edit it in Pengaturan.
 */
export type TreeGuide = { dos: string[]; donts: string[] };
export const DEFAULT_GUIDE: TreeGuide = {
  dos: [
    "Menggunakan kabel tis dan double tip untuk merekatkan hiasan.",
    "Menggunakan kursi yang proper dan aman jika diperlukan.",
    "Membuang sampah pada tempatnya.",
    "Menjaga kebersihan dan kerapihan setelah mendekor.",
    "Berhati-hati dalam mendekor di dekat area kelistrikan.",
    "Menggunakan pakaian yang nyaman untuk mendekorasi.",
  ],
  donts: [
    "Menggunakan area meja kantor untuk dihias.",
    "Menggunakan paku, lem, dan staples untuk merekatkan hiasan.",
    "Mewarnai area kantor yang akan dihias, menggunakan spidol ataupun pewarna lain.",
    "Menggunakan kursi beroda atau kursi kerja sebagai alat bantu memasang dekorasi.",
    "Memotong ataupun menambal tempat yang akan diletakkan dekorasi.",
    "Menggunakan alat atau dekorasi yang bersifat basah (cair, berair).",
  ],
};
/**
 * The panitia's spots, the start until the admin saves their own: capacity 10 each in Yogyakarta
 * (about 61 people take part), 3 each in Bali. The tree area in front of the lobby was dropped on 4 Des 2026.
 */
export const DEFAULT_SPOTS: Spot[] = [
  { id: "lobby-main-office", name: "Lobby Main Office", capacity: 10 },
  { id: "lobby-north-office", name: "Lobby North Office", capacity: 10 },
  { id: "area-center-main-office", name: "Area Center Main Office", capacity: 10 },
  { id: "komunal-atas", name: "Komunal atas", capacity: 10 },
  { id: "tangga-limasan", name: "Tangga & Limasan", capacity: 10 },
  { id: "depan-kantor-bali", name: "Depan Kantor Bali", capacity: 3, site: "bali" },
  { id: "dalam-kantor-bali", name: "Dalam Kantor Bali", capacity: 3, site: "bali" },
  // 4 Des 2026: the rooms of the CEO and the MD, two spots (they were one: Ruang CEO dan MD),
  // each with the same capacity as the others so the people are shared evenly. Both are Yogyakarta spots.
  { id: "ruang-ceo", name: "Ruang CEO", capacity: 10 },
  { id: "ruang-md", name: "Ruang MD", capacity: 10 },
];
export const EMPTY_TREE: TreeSetup = { sessionIds: [], spots: DEFAULT_SPOTS, rules: DEFAULT_RULES, guide: DEFAULT_GUIDE, showCount: false, revealed: false, revealedAt: null };
/** The draw: who is at which spot, and the seed it came from (so it can be told apart from a later one). */
/** `trial`: the demo's draw over a few chosen people (before the event); nobody else is in it. */
export type TreeDraw = { seed: number; drawnAt: string; spotOf: Record<string, string>; trial?: boolean };

const spotSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/, "Kode lokasi tidak dikenal."),
  name: z.string().trim().min(1, "Isi nama lokasi.").max(60, "Nama lokasi paling panjang 60 huruf."),
  capacity: z.number().int("Kapasitas harus bilangan bulat.").min(1, "Kapasitas paling sedikit 1.").max(200, "Kapasitas paling banyak 200."),
  site: z.enum(["jogja", "bali"]).optional(),
});
/** What the panitia may save: 2 to 9 spots with distinct names, at most 5 sessions. */
export const treeSetupSchema = z.object({
  sessionIds: z.array(z.string().uuid("Sesi tidak dikenal.")).max(5, "Paling banyak 5 sesi."),
  spots: z.array(spotSchema).max(MAX_SPOTS, `Paling banyak ${MAX_SPOTS} lokasi.`),
  rules: z.object({
    excludeCategories: z.array(z.string().trim().min(1).max(20)).max(10),
    excludeUnits: z.array(z.string().trim().min(1).max(20)).max(20),
    baliUnits: z.array(z.string().trim().min(1).max(20)).max(20).default(["TEE"]),
    baliIds: z.array(z.string().min(1).max(64)).max(30, "Paling banyak 30 orang tambahan di Bali.").default([]),
  }),
  guide: z.object({
    dos: z.array(z.string().trim().min(1).max(140, "Satu poin paling panjang 140 huruf.")).max(8, "Paling banyak 8 poin."),
    donts: z.array(z.string().trim().min(1).max(140, "Satu poin paling panjang 140 huruf.")).max(8, "Paling banyak 8 poin."),
  }).default(DEFAULT_GUIDE),
  showCount: z.boolean().optional(),
}).superRefine((setup, ctx) => {
  const names = setup.spots.map(spot => spot.name.trim().toLowerCase());
  if (new Set(names).size !== names.length) ctx.addIssue({ code: "custom", path: ["spots"], message: "Ada nama lokasi yang sama." });
  const ids = setup.spots.map(spot => spot.id);
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", path: ["spots"], message: "Ada kode lokasi yang sama." });
});

/** A stored setup, or the empty one when there is none or it cannot be read. */
export function asTreeSetup(value: unknown): TreeSetup {
  if (!value || typeof value !== "object") return EMPTY_TREE;
  const raw = value as Record<string, unknown>;
  const parsed = treeSetupSchema.safeParse({ sessionIds: raw.sessionIds ?? [], spots: raw.spots ?? [], rules: { ...DEFAULT_RULES, ...(raw.rules ?? {}) }, showCount: raw.showCount === true });
  if (!parsed.success) return EMPTY_TREE;
  // A guide that cannot be read never costs the setup: it falls back to the default lines.
  const guide = treeSetupSchema.shape.guide.safeParse(raw.guide);
  return { ...parsed.data, guide: guide.success ? guide.data : DEFAULT_GUIDE, showCount: raw.showCount === true, revealed: raw.revealed === true, revealedAt: typeof raw.revealedAt === "string" ? raw.revealedAt : null };
}

/**
 * A setup the panitia saved before 4 Des 2026, brought up to date by itself (only while nobody is drawn
 * yet: a draw keeps the spot codes it was made with): "Area depan Lobby yang ada pohon" is dropped, and
 * the one room of the CEO and the MD (Ruang CEO dan MD, or Ruang BOD before it) becomes two spots, Ruang
 * CEO and Ruang MD, each with the capacity the one had. Nothing else changes; a setup already in the new
 * shape comes back as it is.
 */
export function upgradeTreeSetup(setup: TreeSetup): TreeSetup {
  const old = new Set(["ruang-ceo-md", "ruang-bod"]);
  const have = new Set(setup.spots.map(spot => spot.id));
  const spots = setup.spots.flatMap((spot): Spot[] => {
    if (spot.id === "area-depan-lobby-pohon") return [];
    if (!old.has(spot.id) || have.has("ruang-ceo") || have.has("ruang-md")) return [spot];
    return [{ id: "ruang-ceo", name: "Ruang CEO", capacity: spot.capacity, ...(spot.site ? { site: spot.site } : {}) }, { id: "ruang-md", name: "Ruang MD", capacity: spot.capacity, ...(spot.site ? { site: spot.site } : {}) }];
  });
  if (spots.length === setup.spots.length && spots.every((spot, index) => spot === setup.spots[index])) return setup;
  return { ...setup, spots: spots.slice(0, MAX_SPOTS) };
}

/** A stored draw, or null. */
export function asTreeDraw(value: unknown): TreeDraw | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.seed !== "number" || typeof raw.drawnAt !== "string" || !raw.spotOf || typeof raw.spotOf !== "object") return null;
  const spotOf: Record<string, string> = {};
  for (const [id, spot] of Object.entries(raw.spotOf as Record<string, unknown>)) if (typeof spot === "string") spotOf[id] = spot;
  return { seed: raw.seed, drawnAt: raw.drawnAt, spotOf, ...(raw.trial === true ? { trial: true } : {}) };
}

/** A new spot's code from its name ("Lobi depan" → "lobi-depan"), unique among the others. */
export function spotId(name: string, taken: string[]): string {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "lokasi";
  let id = base;
  for (let n = 2; taken.includes(id); n += 1) id = `${base}-${n}`;
  return id;
}
