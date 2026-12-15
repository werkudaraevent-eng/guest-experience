/*
 * Pembagi kelompok adil (Admin WAM → Main WAM → Kelompok): menyusun orang ke kelompok dengan sasaran lunak
 * (sebaran unit, department, division, level jabatan, MBTI, jawaban kuesioner berjenjang rekan/fasil, minat, rekan yang
 * ingin dikenal, teman sekamar). Ukuran kelompok diatur lewat minSize dan maxSize (bawaan 4–5; WAM 2026 memakai 5–7).
 * Pure and deterministic per seed: no database, no clock, tested without a server.
 *
 * Hard rules: everyone lands in exactly one kelompok, sizes differ by at most one and stay within minSize–maxSize
 * (4–5 by default) whenever some number of kelompok allows it, locked people stay, and a kelompok that holds locked people
 * keeps the size it was given up front (the largest sizes go to the kelompok with the most locked people), so locking two
 * people into one kelompok also means that kelompok is one of the larger ones.
 * Soft goals: the weighted sum of deviations below, minimised by an even first deal plus local search (swap two people,
 * move a person between a larger and a smaller kelompok, simulated annealing with several restarts, then a greedy pass).
 *
 * Privacy: the input carries only what the questionnaire marks "rekan" or "fasil" (visible to facilitators for forming
 * kelompok). Never pass answers read at "hr", "hronly", "pilih" or "anon", nor birthday or health data. This module has no
 * field for them on purpose.
 */

export type BalanceLevel = "pimpinan" | "senior" | "madya" | "magang" | "harian";
export const BALANCE_LEVELS: readonly BalanceLevel[] = ["pimpinan", "senior", "madya", "magang", "harian"];
export const levelLabels: Record<BalanceLevel, string> = { pimpinan: "Pimpinan", senior: "Senior", madya: "Madya", magang: "Magang", harian: "Harian" };

/** Level from a JOB POSITION, with the rule that matched so the owner can see and correct the mapping. */
const LEVEL_RULES: { level: BalanceLevel; pattern: RegExp; rule: string }[] = [
  { level: "magang", pattern: /\b(intern|internship|magang)\b/i, rule: "Memuat Intern, Internship, atau Magang" },
  { level: "harian", pattern: /\b(daily worker|harian)\b/i, rule: "Memuat Daily Worker atau Harian" },
  { level: "pimpinan", pattern: /\b(chief|ceo|coo|cfo|managing director|director|direktur|general manager)\b/i, rule: "Memuat Chief, Director, atau General Manager" },
  { level: "senior", pattern: /\b(head|manager|lead|kepala|manajer)\b/i, rule: "Memuat Head, Manager, atau Lead" },
];
export function deriveLevel(jobPosition: string | null | undefined): { level: BalanceLevel; rule: string } {
  const text = (jobPosition ?? "").trim();
  if (!text) return { level: "madya", rule: "Jabatan kosong: dianggap madya" };
  for (const entry of LEVEL_RULES) if (entry.pattern.test(text)) return { level: entry.level, rule: entry.rule };
  return { level: "madya", rule: "Selain di atas (staff, analyst, executive, koordinator, dan sejenisnya)" };
}

/** Four letters, or null. "INFP-T" reads as INFP. */
export function normalizeMbti(value: string | null | undefined): string | null {
  const match = (value ?? "").trim().toUpperCase().match(/^([EI][SN][TF][JP])(?:[-\s]?[AT])?$/);
  return match ? match[1] : null;
}

/* ── Parameters ───────────────────────────────────────────────────────────────────────────────── */

export const BALANCE_PARAMS = [
  { key: "roommate", label: "Teman sekamar beda kelompok", hint: "Pasangan sekamar yang jatuh di kelompok yang sama." },
  { key: "unit", label: "Sebaran unit business", hint: "Selisih jumlah tiap unit dari porsinya di seluruh peserta, supaya unit kecil tidak menumpuk." },
  { key: "department", label: "Department berbeda", hint: "Pasangan satu kelompok yang berasal dari department yang sama." },
  { key: "division", label: "Division berbeda", hint: "Pasangan satu kelompok yang berasal dari division yang sama." },
  { key: "level", label: "Campuran level jabatan", hint: "Selisih jumlah tiap level dari porsinya di seluruh peserta, supaya tiap kelompok bercampur serupa." },
  { key: "senior", label: "Pimpinan dan senior tersebar", hint: "Pasangan pimpinan atau senior yang berada di kelompok yang sama." },
  { key: "mbtiAxis", label: "Keseimbangan MBTI per dimensi", hint: "Selisih jumlah E/I, S/N, T/F, J/P dari porsinya di seluruh peserta, ditambah kelompok yang tidak punya satu kutub." },
  { key: "mbtiRepeat", label: "Tipe MBTI tidak berulang", hint: "Orang bertipe sama dalam satu kelompok; tiga orang atau lebih dihitung jauh lebih berat." },
  { key: "mbtiUnknown", label: "MBTI kosong tersebar", hint: "Selisih jumlah orang tanpa MBTI dari rata-rata, supaya tidak ada kelompok yang gelap datanya." },
  { key: "roles", label: "Peran dalam tim beragam", hint: "Selisih jumlah tiap peran tim (pencetus ide, eksekutor, dan seterusnya) dari porsinya di seluruh peserta." },
  { key: "comfort", label: "Kenyamanan di kelompok tersebar", hint: "Selisih jumlah tiap jawaban \"paling nyaman di mana\" dari porsinya." },
  { key: "fitness", label: "Kesiapan fisik tersebar", hint: "Selisih jumlah tiap tingkat kesiapan aktivitas fisik dari porsinya." },
  { key: "voice", label: "Cara menyampaikan pendapat tersebar", hint: "Selisih jumlah tiap cara menyampaikan pendapat di meeting dari porsinya." },
  { key: "uncomfortable", label: "Aktivitas tidak nyaman tersebar", hint: "Selisih jumlah tiap jawaban aktivitas yang tidak nyaman dari porsinya." },
  { key: "answersUnknown", label: "Belum mengisi kuesioner tersebar", hint: "Selisih jumlah orang yang belum mengisi dari rata-rata." },
  { key: "interests", label: "Ada minat yang sama", hint: "Orang yang tidak punya minat sama dengan anggota lain di kelompoknya (hobi, aktivitas bareng, genre musik)." },
  { key: "wants", label: "Rekan yang ingin dikenal", hint: "Orang yang menulis rekan yang ingin dikenal, tetapi tidak satu pun ada di kelompoknya." },
  { key: "coordDept", label: "Department yang sering dikoordinasi", hint: "Orang yang tidak punya rekan dari department yang paling sering ia ajak koordinasi." },
] as const;
export type BalanceParam = (typeof BALANCE_PARAMS)[number]["key"];
export type BalanceWeights = Record<BalanceParam, number>;

export const DEFAULT_WEIGHTS: BalanceWeights = {
  roommate: 10, unit: 2, department: 6, division: 2, level: 1.2, senior: 2,
  mbtiAxis: 0.8, mbtiRepeat: 1.5, mbtiUnknown: 0.6,
  roles: 0.7, comfort: 0.8, fitness: 1, voice: 0.6, uncomfortable: 0.5, answersUnknown: 1,
  interests: 2.5, wants: 1.5, coordDept: 0.5,
};

const P_INDEX = Object.fromEntries(BALANCE_PARAMS.map((param, index) => [param.key, index])) as Record<BalanceParam, number>;
const P = BALANCE_PARAMS.length;

/* ── Input and output ─────────────────────────────────────────────────────────────────────────── */

/** Only answers read at level rekan or fasil. A missing field means "not answered". */
export type BalanceAnswers = {
  roles?: string[];          // kunci 34
  comfort?: string | null;   // kunci 20
  fitness?: string | null;   // kunci 35
  voice?: string | null;     // kunci E4
  uncomfortable?: string[];  // kunci 36
  hobbies?: string[];        // kunci 17
  activities?: string[];     // kunci 21
  genres?: string[];         // kunci 37
  coordDept?: string | null; // kunci E1
};

export type BalancePerson = {
  id: string;
  name: string;
  unit?: string | null;
  department?: string | null;
  division?: string | null;
  level?: BalanceLevel | null;
  mbti?: string | null;
  /** null = has not answered the questionnaire. */
  answers?: BalanceAnswers | null;
  /** Ids of people this person wants to get to know (kunci 23). Unknown ids are ignored. */
  wants?: string[];
  /** Ids of roommates (from the room list, when it exists). Taken as symmetric. */
  roommates?: string[];
};

export type BalanceInput = {
  people: BalancePerson[];
  /** Fixed number of kelompok; otherwise the fewest that keep every size within maxSize. See `groupCountOptions` for the others. */
  groupCount?: number;
  /** Smallest and largest kelompok size allowed (defaults 4 and 5). Sizes always differ by at most one. */
  minSize?: number;
  maxSize?: number;
  weights?: Partial<BalanceWeights>;
  /**
   * Person id → kelompok number (1-based). These people never move, and the kelompok that holds them keeps its size:
   * the larger sizes go first to the kelompok with the most locked people. Two people who must share a kelompok are
   * simply locked to the same number.
   */
  locks?: Record<string, number>;
  seed?: number;
  /** Search effort. Defaults suit about 70 people; tests use small numbers. */
  restarts?: number;
  iterations?: number;
  randomSamples?: number;
  /** Effort of the per-parameter search that estimates what is attainable (iterations 0 skips it and floors stay 0). */
  floorRestarts?: number;
  floorIterations?: number;
};

export type ParamReport = {
  key: BalanceParam;
  label: string;
  hint: string;
  weight: number;
  /** Raw (unweighted) total over all kelompok, and the mean of random assignments. */
  cost: number;
  randomMean: number;
  /** Best this parameter reaches when the search optimises it alone (an estimate of what is attainable). */
  floor: number;
  /** 0–100: 0 = no better than random, 100 = as good as optimising this parameter alone. Null when there is nothing to gain. */
  score: number | null;
  worstGroup: number;
  worstValue: number;
};

/** Plain counts of what the kelompok look like, for the report. */
export type BalanceFacts = {
  departmentPairs: number;
  divisionPairs: number;
  /** Kelompok with two or more people of a unit other than the largest one. */
  unitMinorityGroups: number;
  /** Kelompok with two or more pimpinan or senior. */
  seniorHeavyGroups: number;
  /** Kelompok with no pimpinan or senior at all. */
  noSeniorGroups: number;
  mbtiSameTypePairs: number;
  /** Kelompok with three or more people of one MBTI type. */
  mbtiTripleGroups: number;
  /** (kelompok, dimension) pairs, with three or more known MBTI, that lack a pole at least 20% of people have. */
  mbtiMissingPole: number;
  /** Mean number of different team roles per kelompok. */
  roleCoverage: number;
  peopleWithoutInterest: number;
  wantsMet: number;
  wantsTotal: number;
  coordMet: number;
  coordTotal: number;
  roommatePairs: number;
};

export type BalanceGroup = { number: number; ids: string[] };

export type BalanceResult = {
  seed: number;
  groups: BalanceGroup[];
  sizes: number[];
  /** Weighted sum of all deviations (lower is better). */
  cost: number;
  groupCosts: number[];
  /** 0–100, mean of the per-parameter scores weighted by the parameter weights. */
  fairness: number;
  params: ParamReport[];
  facts: BalanceFacts;
  randomFacts: BalanceFacts;
  random: { samples: number; meanCost: number; bestCost: number };
  warnings: string[];
};

export class BalanceError extends Error {
  constructor(message: string) { super(message); this.name = "BalanceError"; }
}

/* ── Sizes ────────────────────────────────────────────────────────────────────────────────────── */

export const DEFAULT_MIN_SIZE = 4;
export const DEFAULT_MAX_SIZE = 5;

/** The size range, checked: whole numbers, at least 1, and the largest not below the smallest. */
function checkedSizes(options: { minSize?: number; maxSize?: number }): { minSize: number; maxSize: number } {
  const minSize = options.minSize ?? DEFAULT_MIN_SIZE, maxSize = options.maxSize ?? DEFAULT_MAX_SIZE;
  if (!Number.isInteger(minSize) || !Number.isInteger(maxSize) || minSize < 1 || maxSize < minSize) {
    throw new BalanceError(`Ukuran kelompok ${minSize}–${maxSize} tidak masuk akal: pakai bilangan bulat, paling kecil 1, dan batas atas tidak di bawah batas bawah.`);
  }
  return { minSize, maxSize };
}

/** The even split of `total` people over `count` kelompok: sizes differ by at most one, larger kelompok first. */
function balancedSizes(total: number, count: number): number[] {
  const base = Math.floor(total / count), extra = total % count;
  return Array.from({ length: count }, (_, index) => base + (index < extra ? 1 : 0));
}

/** Sizes as "9 kelompok berisi 7, 1 berisi 6" data: largest size first. */
export function sizeLayout(sizes: readonly number[]): { size: number; groups: number }[] {
  const counts = new Map<number, number>();
  for (const size of sizes) counts.set(size, (counts.get(size) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[0] - a[0]).map(([size, groups]) => ({ size, groups }));
}

export function groupSizes(total: number, options: { groupCount?: number; minSize?: number; maxSize?: number } = {}): { count: number; sizes: number[]; warnings: string[] } {
  const { minSize, maxSize } = checkedSizes(options);
  const warnings: string[] = [];
  if (total <= 0) return { count: 0, sizes: [], warnings };
  const count = Math.max(1, Math.min(total, options.groupCount ?? Math.ceil(total / maxSize)));
  const sizes = balancedSizes(total, count);
  const smallest = Math.min(...sizes), largest = Math.max(...sizes);
  if (smallest < minSize || largest > maxSize) warnings.push(`Dengan ${total} orang dan ${count} kelompok, ukuran kelompok ${smallest}–${largest}, di luar ${minSize}–${maxSize}.`);
  return { count, sizes, warnings };
}

export type GroupCountOption = { count: number; sizes: number[]; layout: { size: number; groups: number }[]; mean: number };

/**
 * Every number of kelompok whose even split keeps all sizes within minSize–maxSize (from the fewest, which has the
 * largest kelompok, to the most). Empty when no number fits, for example 8 people with sizes 5–7.
 */
export function groupCountOptions(total: number, options: { minSize?: number; maxSize?: number } = {}): GroupCountOption[] {
  const { minSize, maxSize } = checkedSizes(options);
  if (total <= 0) return [];
  const list: GroupCountOption[] = [];
  for (let count = Math.ceil(total / maxSize); count <= Math.floor(total / minSize); count++) {
    const sizes = balancedSizes(total, count);
    list.push({ count, sizes, layout: sizeLayout(sizes), mean: total / count });
  }
  return list;
}

/* ── Compile: people → integer arrays ─────────────────────────────────────────────────────────── */

const fold = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

type Cat = { param: number; K: number; total: number[]; M: number; vals: number[][] };

type Compiled = {
  n: number;
  ids: string[];
  cats: Cat[];
  dept: Int16Array; deptK: number;
  div: Int16Array; divK: number;
  seniorFlag: Uint8Array;
  unitOf: Int16Array; unitCount: number[]; largestUnit: number;
  mbtiType: Int8Array; poles: Int8Array; poleShare: number[]; unknownMbti: number;
  hasAnswers: Uint8Array; unknownAnswers: number;
  tokens: number[][]; tokenWeight: number[];
  roleVals: number[][]; roleK: number;
  wants: number[][]; coord: Int16Array; roommates: number[][];
  levelRank: Int8Array;
  scratch: { cat: Float64Array; dept: Int16Array; div: Int16Array; type: Int16Array; token: Int16Array; mark: Uint8Array; raw: Float64Array };
};

function interner() {
  const map = new Map<string, number>();
  return { id(value: string): number { const key = fold(value); if (!key) return -1; let at = map.get(key); if (at === undefined) { at = map.size; map.set(key, at); } return at; }, get size() { return map.size; } };
}

function compile(people: readonly BalancePerson[]): Compiled {
  const n = people.length;
  const indexOf = new Map(people.map((person, index) => [person.id, index] as const));
  const units = interner(), depts = interner(), divs = interner();
  const unitOf = new Int16Array(n), dept = new Int16Array(n), div = new Int16Array(n);
  const levelRank = new Int8Array(n), seniorFlag = new Uint8Array(n);
  const levelVals: number[][] = [], unitVals: number[][] = [];
  const mbtiType = new Int8Array(n).fill(-1), poles = new Int8Array(n * 4).fill(-1);
  const hasAnswers = new Uint8Array(n);
  const interners = { comfort: interner(), fitness: interner(), voice: interner(), role: interner(), uncomfortable: interner(), token: interner() };
  const comfortVals: number[][] = [], fitnessVals: number[][] = [], voiceVals: number[][] = [], roleVals: number[][] = [], uncomfortableVals: number[][] = [];
  const tokens: number[][] = [];
  const tokenKind: number[] = []; // 1 for hobby and activity, 0.5 for genre; set when the token is first seen
  const coordNames: (string | null)[] = [];
  const uniq = (list: number[]) => [...new Set(list.filter(id => id >= 0))];

  people.forEach((person, index) => {
    const unit = person.unit ? units.id(person.unit) : -1;
    unitOf[index] = unit; unitVals.push(unit >= 0 ? [unit] : []);
    dept[index] = person.department ? depts.id(person.department) : -1;
    div[index] = person.division ? divs.id(person.division) : -1;
    const level = person.level ? BALANCE_LEVELS.indexOf(person.level) : -1;
    levelRank[index] = level; levelVals.push(level >= 0 ? [level] : []);
    seniorFlag[index] = level === 0 || level === 1 ? 1 : 0;
    const mbti = normalizeMbti(person.mbti);
    if (mbti) {
      // E,S,T,J = 1; I,N,F,P = 0; type index 0..15 from the four bits.
      const bits = [mbti[0] === "E" ? 1 : 0, mbti[1] === "S" ? 1 : 0, mbti[2] === "T" ? 1 : 0, mbti[3] === "J" ? 1 : 0];
      bits.forEach((bit, d) => { poles[index * 4 + d] = bit; });
      mbtiType[index] = bits[0] * 8 + bits[1] * 4 + bits[2] * 2 + bits[3];
    }
    const answers = person.answers ?? null;
    hasAnswers[index] = answers ? 1 : 0;
    comfortVals.push(answers?.comfort ? uniq([interners.comfort.id(answers.comfort)]) : []);
    fitnessVals.push(answers?.fitness ? uniq([interners.fitness.id(answers.fitness)]) : []);
    voiceVals.push(answers?.voice ? uniq([interners.voice.id(answers.voice)]) : []);
    roleVals.push(uniq((answers?.roles ?? []).map(value => interners.role.id(value))));
    uncomfortableVals.push(uniq((answers?.uncomfortable ?? []).map(value => interners.uncomfortable.id(value))));
    const mine: number[] = [];
    const add = (values: string[] | undefined, prefix: string, weight: number) => {
      for (const value of values ?? []) {
        const id = interners.token.id(`${prefix}:${value}`);
        if (id < 0) continue;
        tokenKind[id] = weight;
        mine.push(id);
      }
    };
    add(answers?.hobbies, "h", 1); add(answers?.activities, "a", 1); add(answers?.genres, "g", 0.5);
    tokens.push([...new Set(mine)]);
    coordNames.push(answers?.coordDept ?? null);
  });

  const deptLookup = new Map<string, number>();
  people.forEach((person, index) => { if (person.department && dept[index] >= 0) deptLookup.set(fold(person.department), dept[index]); });
  const coord = new Int16Array(n).fill(-1);
  coordNames.forEach((name, index) => { if (name) { const at = deptLookup.get(fold(name)); if (at !== undefined) coord[index] = at; } });

  const wants = people.map(person => uniq((person.wants ?? []).map(id => indexOf.get(id) ?? -1)));
  wants.forEach((list, index) => { const at = list.indexOf(index); if (at >= 0) list.splice(at, 1); });
  const roommates: number[][] = people.map(() => []);
  people.forEach((person, index) => {
    for (const id of person.roommates ?? []) {
      const other = indexOf.get(id);
      if (other === undefined || other === index) continue;
      if (!roommates[index].includes(other)) roommates[index].push(other);
      if (!roommates[other].includes(index)) roommates[other].push(index);
    }
  });

  const makeCat = (param: BalanceParam, K: number, vals: number[][]): Cat => {
    const total = new Array<number>(K).fill(0);
    let M = 0;
    for (const list of vals) { if (list.length) M++; for (const value of list) total[value]++; }
    return { param: P_INDEX[param], K, total, M, vals };
  };
  const cats = [
    makeCat("unit", units.size, unitVals), makeCat("level", BALANCE_LEVELS.length, levelVals),
    makeCat("roles", interners.role.size, roleVals), makeCat("comfort", interners.comfort.size, comfortVals),
    makeCat("fitness", interners.fitness.size, fitnessVals), makeCat("voice", interners.voice.size, voiceVals),
    makeCat("uncomfortable", interners.uncomfortable.size, uncomfortableVals),
  ];
  const unitCount = cats[0].total.slice();
  const largestUnit = unitCount.length ? unitCount.indexOf(Math.max(...unitCount)) : -1;

  const knownMbti = Array.from(mbtiType).filter(type => type >= 0).length;
  const poleShare = [0, 1, 2, 3].map(d => {
    let ones = 0;
    for (let i = 0; i < n; i++) if (poles[i * 4 + d] === 1) ones++;
    return knownMbti ? ones / knownMbti : 0;
  });
  const maxK = Math.max(1, ...cats.map(cat => cat.K));
  return {
    n, ids: people.map(person => person.id), cats,
    dept, deptK: depts.size, div, divK: divs.size, seniorFlag, unitOf, unitCount, largestUnit,
    mbtiType, poles, poleShare, unknownMbti: n - knownMbti,
    hasAnswers, unknownAnswers: n - Array.from(hasAnswers).filter(Boolean).length,
    tokens, tokenWeight: tokenKind, roleVals, roleK: interners.role.size,
    wants, coord, roommates, levelRank,
    scratch: {
      cat: new Float64Array(maxK), dept: new Int16Array(Math.max(1, depts.size)), div: new Int16Array(Math.max(1, divs.size)),
      type: new Int16Array(16), token: new Int16Array(Math.max(1, interners.token.size)), mark: new Uint8Array(n), raw: new Float64Array(P),
    },
  };
}

/* ── Cost of one kelompok ─────────────────────────────────────────────────────────────────────── */

/**
 * Fills `raw` (one slot per parameter, unweighted) for the people in `members[0..count)` and returns the weighted sum.
 * Every term depends only on the kelompok's own members and on totals fixed up front, so a swap re-prices two kelompok.
 */
function evalGroup(c: Compiled, weights: Float64Array, members: ArrayLike<number>, count: number, raw: Float64Array): number {
  const s = c.scratch;
  raw.fill(0);

  // Proportional deviation: how far each value's count is from its share of the whole.
  for (const cat of c.cats) {
    if (cat.M === 0) continue;
    s.cat.fill(0, 0, cat.K);
    let m = 0;
    for (let a = 0; a < count; a++) {
      const list = cat.vals[members[a]];
      if (list.length) { m++; for (const value of list) s.cat[value]++; }
    }
    const share = m / cat.M;
    let cost = 0;
    for (let value = 0; value < cat.K; value++) { const diff = s.cat[value] - cat.total[value] * share; cost += diff * diff; }
    raw[cat.param] += cost;
  }

  let seniors = 0, known = 0, unknownAnswers = 0;
  const ones = [0, 0, 0, 0];
  for (let a = 0; a < count; a++) {
    const i = members[a];
    const d = c.dept[i];
    if (d >= 0) { raw[P_INDEX.department] += s.dept[d]; s.dept[d]++; }
    const v = c.div[i];
    if (v >= 0) { raw[P_INDEX.division] += s.div[v]; s.div[v]++; }
    if (c.seniorFlag[i]) seniors++;
    const type = c.mbtiType[i];
    if (type >= 0) {
      known++;
      const e = s.type[type];
      if (e > 0) raw[P_INDEX.mbtiRepeat] += 2 * e - 1;
      s.type[type]++;
      for (let k = 0; k < 4; k++) ones[k] += c.poles[i * 4 + k];
    }
    if (!c.hasAnswers[i]) unknownAnswers++;
    for (const token of c.tokens[i]) s.token[token]++;
    s.mark[i] = 1;
  }
  raw[P_INDEX.senior] = (seniors * (seniors - 1)) / 2;

  if (known > 0) {
    for (let k = 0; k < 4; k++) {
      const diff = ones[k] - c.poleShare[k] * known;
      raw[P_INDEX.mbtiAxis] += diff * diff;
      if (known >= 3) {
        if (ones[k] === 0 && c.poleShare[k] >= 0.2) raw[P_INDEX.mbtiAxis] += 1;
        if (ones[k] === known && c.poleShare[k] <= 0.8) raw[P_INDEX.mbtiAxis] += 1;
      }
    }
  }
  const unknownDiff = (count - known) - (c.unknownMbti * count) / c.n;
  raw[P_INDEX.mbtiUnknown] = unknownDiff * unknownDiff;
  const answerDiff = unknownAnswers - (c.unknownAnswers * count) / c.n;
  raw[P_INDEX.answersUnknown] = answerDiff * answerDiff;

  for (let a = 0; a < count; a++) {
    const i = members[a];
    const list = c.tokens[i];
    if (list.length) {
      let shared = 0;
      for (const token of list) if (s.token[token] >= 2) shared += c.tokenWeight[token];
      if (shared < 2) raw[P_INDEX.interests] += (2 - shared) / 2;
    }
    const wanted = c.wants[i];
    if (wanted.length) {
      let met = false;
      for (const other of wanted) if (s.mark[other]) { met = true; break; }
      if (!met) raw[P_INDEX.wants] += 1;
    }
    const target = c.coord[i];
    if (target >= 0 && s.dept[target] - (c.dept[i] === target ? 1 : 0) < 1) raw[P_INDEX.coordDept] += 1;
    for (const other of c.roommates[i]) if (other > i && s.mark[other]) raw[P_INDEX.roommate] += 1;
  }

  // Reset only what this kelompok touched.
  for (let a = 0; a < count; a++) {
    const i = members[a];
    if (c.dept[i] >= 0) s.dept[c.dept[i]] = 0;
    if (c.div[i] >= 0) s.div[c.div[i]] = 0;
    if (c.mbtiType[i] >= 0) s.type[c.mbtiType[i]] = 0;
    for (const token of c.tokens[i]) s.token[token] = 0;
    s.mark[i] = 0;
  }
  let total = 0;
  for (let p = 0; p < P; p++) total += weights[p] * raw[p];
  return total;
}

/* ── Search ───────────────────────────────────────────────────────────────────────────────────── */

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rng = () => number;

function shuffle<T>(list: T[], rng: Rng): T[] {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

/** Sizes with the larger kelompok going first to those that already hold the most locked people. */
function layoutSizes(count: number, total: number, lockedPerGroup: number[]): number[] {
  const base = Math.floor(total / count), extra = total % count;
  const order = Array.from({ length: count }, (_, index) => index).sort((a, b) => lockedPerGroup[b] - lockedPerGroup[a] || a - b);
  const sizes = new Array<number>(count).fill(base);
  for (let k = 0; k < extra; k++) sizes[order[k]]++;
  return sizes;
}

type Setup = {
  c: Compiled; weights: Float64Array; sizes: number[]; lock: Int16Array; free: number[];
  /** 1 for a kelompok that holds locked people: its size is fixed, so people never move into or out of it by a size-changing move. */
  pinned: Uint8Array;
  baseline: { samples: number; mean: Float64Array; meanCost: number; bestCost: number; facts: BalanceFacts };
  floors: Float64Array;
  warnings: string[]; minSize: number; maxSize: number;
};

function dealRandom(setup: Setup, rng: Rng): Int16Array {
  const { c, sizes, lock, free } = setup;
  const assign = new Int16Array(c.n).fill(-1);
  const room = sizes.slice();
  for (let i = 0; i < c.n; i++) if (lock[i] >= 0) { assign[i] = lock[i]; room[lock[i]]--; }
  const order = shuffle(free.slice(), rng);
  let g = 0;
  for (const i of order) { while (room[g] === 0) g++; assign[i] = g; room[g]--; }
  return assign;
}

/** First deal: rank by level, then deal around the kelompok in a snake so each gets a similar mix. */
function dealBalanced(setup: Setup, rng: Rng): Int16Array {
  const { c, sizes, lock, free } = setup;
  const assign = new Int16Array(c.n).fill(-1);
  const room = sizes.slice();
  for (let i = 0; i < c.n; i++) if (lock[i] >= 0) { assign[i] = lock[i]; room[lock[i]]--; }
  const order = shuffle(free.slice(), rng).sort((a, b) => (c.levelRank[a] < 0 ? 9 : c.levelRank[a]) - (c.levelRank[b] < 0 ? 9 : c.levelRank[b]));
  const lane = shuffle(Array.from({ length: sizes.length }, (_, index) => index), rng);
  let at = 0, step = 1;
  for (const i of order) {
    let guard = 0;
    while (room[lane[at]] === 0 && guard++ < lane.length * 2) {
      at += step;
      if (at >= lane.length) { at = lane.length - 1; step = -1; } else if (at < 0) { at = 0; step = 1; }
    }
    assign[i] = lane[at]; room[lane[at]]--;
    at += step;
    if (at >= lane.length) { at = lane.length - 1; step = -1; } else if (at < 0) { at = 0; step = 1; }
  }
  return assign;
}

function membersOf(assign: Int16Array, groups: number): number[][] {
  const lists: number[][] = Array.from({ length: groups }, () => []);
  for (let i = 0; i < assign.length; i++) lists[assign[i]].push(i);
  return lists;
}

function totalCost(setup: Setup, assign: Int16Array): number {
  const lists = membersOf(assign, setup.sizes.length);
  let total = 0;
  for (const list of lists) total += evalGroup(setup.c, setup.weights, list, list.length, setup.c.scratch.raw);
  return total;
}

/** Simulated annealing from one first deal, then a greedy pass until no single move helps. */
function search(setup: Setup, seed: number, iterations: number): { assign: Int16Array; cost: number } {
  const { c, weights, lock, free, pinned } = setup;
  const rng = mulberry32(seed);
  const assign = dealBalanced(setup, rng);
  const G = setup.sizes.length;
  if (free.length < 2 || G < 2) return { assign, cost: totalCost(setup, assign) };

  const groups = membersOf(assign, G);
  const raw = c.scratch.raw;
  const gcost = groups.map(list => evalGroup(c, weights, list, list.length, raw));
  let current = gcost.reduce((a, b) => a + b, 0);
  const posOf = new Int16Array(c.n);
  groups.forEach(list => list.forEach((person, at) => { posOf[person] = at; }));
  const maxLen = Math.max(...groups.map(list => list.length)) + 1;
  const tA = new Array<number>(maxLen), tB = new Array<number>(maxLen);

  const priceSwap = (a: number, b: number) => {
    const ga = assign[a], gb = assign[b];
    const la = groups[ga], lb = groups[gb];
    for (let k = 0; k < la.length; k++) tA[k] = la[k];
    for (let k = 0; k < lb.length; k++) tB[k] = lb[k];
    tA[posOf[a]] = b; tB[posOf[b]] = a;
    const ca = evalGroup(c, weights, tA, la.length, raw), cb = evalGroup(c, weights, tB, lb.length, raw);
    return { ca, cb, delta: ca + cb - gcost[ga] - gcost[gb] };
  };
  const applySwap = (a: number, b: number, ca: number, cb: number) => {
    const ga = assign[a], gb = assign[b];
    const pa = posOf[a], pb = posOf[b];
    groups[ga][pa] = b; groups[gb][pb] = a;
    posOf[a] = pb; posOf[b] = pa;
    assign[a] = gb; assign[b] = ga;
    current += ca + cb - gcost[ga] - gcost[gb];
    gcost[ga] = ca; gcost[gb] = cb;
  };
  const priceMove = (a: number, to: number) => {
    const from = assign[a];
    const lf = groups[from], lt = groups[to];
    let nf = 0;
    for (let k = 0; k < lf.length; k++) if (lf[k] !== a) tA[nf++] = lf[k];
    for (let k = 0; k < lt.length; k++) tB[k] = lt[k];
    tB[lt.length] = a;
    const cf = evalGroup(c, weights, tA, nf, raw), ct = evalGroup(c, weights, tB, lt.length + 1, raw);
    return { cf, ct, delta: cf + ct - gcost[from] - gcost[to] };
  };
  const applyMove = (a: number, to: number, cf: number, ct: number) => {
    const from = assign[a];
    groups[from] = groups[from].filter(person => person !== a);
    groups[from].forEach((person, at) => { posOf[person] = at; });
    posOf[a] = groups[to].length; groups[to].push(a);
    assign[a] = to;
    current += cf + ct - gcost[from] - gcost[to];
    gcost[from] = cf; gcost[to] = ct;
  };
  // A person may move from a larger to a smaller kelompok: the multiset of sizes stays the same.
  const sizeNow = () => groups.map(list => list.length);
  const pickMovePair = (): [number, number] | null => {
    const sizes = sizeNow();
    const top = Math.max(...sizes), bottom = Math.min(...sizes);
    if (top - bottom !== 1) return null;
    const bigger = sizes.flatMap((size, g) => (size === top && !pinned[g] ? [g] : []));
    const smaller = sizes.flatMap((size, g) => (size === bottom && !pinned[g] ? [g] : []));
    if (!bigger.length || !smaller.length) return null;
    return [bigger[Math.floor(rng() * bigger.length)], smaller[Math.floor(rng() * smaller.length)]];
  };

  // Start temperature from the typical size of an uphill swap.
  let uphill = 0, uphillN = 0;
  for (let t = 0; t < 200; t++) {
    const a = free[Math.floor(rng() * free.length)], b = free[Math.floor(rng() * free.length)];
    if (assign[a] === assign[b]) continue;
    const { delta } = priceSwap(a, b);
    if (delta > 0) { uphill += delta; uphillN++; }
  }
  const t0 = uphillN ? (uphill / uphillN) * 0.8 : 1, tEnd = t0 * 0.002;
  let best = assign.slice(), bestCost = current;

  for (let it = 0; it < iterations; it++) {
    const temp = t0 * Math.pow(tEnd / t0, it / iterations);
    if (rng() < 0.15) {
      const pair = pickMovePair();
      if (pair) {
        const candidates = groups[pair[0]].filter(person => lock[person] < 0);
        if (candidates.length) {
          const a = candidates[Math.floor(rng() * candidates.length)];
          const { cf, ct, delta } = priceMove(a, pair[1]);
          if (delta <= 0 || rng() < Math.exp(-delta / temp)) applyMove(a, pair[1], cf, ct);
        }
      }
    } else {
      const a = free[Math.floor(rng() * free.length)], b = free[Math.floor(rng() * free.length)];
      if (assign[a] !== assign[b]) {
        const { ca, cb, delta } = priceSwap(a, b);
        if (delta <= 0 || rng() < Math.exp(-delta / temp)) applySwap(a, b, ca, cb);
      }
    }
    if (current < bestCost - 1e-9) { bestCost = current; best = assign.slice(); }
  }

  // Greedy pass on the best state found.
  const finalGroups = membersOf(best, G);
  groups.forEach((_, g) => { groups[g] = finalGroups[g]; });
  for (let g = 0; g < G; g++) { groups[g].forEach((person, at) => { posOf[person] = at; assign[person] = g; }); gcost[g] = evalGroup(c, weights, groups[g], groups[g].length, raw); }
  current = gcost.reduce((a, b) => a + b, 0);
  for (let pass = 0; pass < 60; pass++) {
    let improved = false;
    for (let x = 0; x < free.length; x++) {
      for (let y = x + 1; y < free.length; y++) {
        const a = free[x], b = free[y];
        if (assign[a] === assign[b]) continue;
        const { ca, cb, delta } = priceSwap(a, b);
        if (delta < -1e-9) { applySwap(a, b, ca, cb); improved = true; }
      }
    }
    const sizes = sizeNow();
    if (Math.max(...sizes) - Math.min(...sizes) === 1) {
      const top = Math.max(...sizes);
      for (const a of free) {
        const from = assign[a];
        if (sizes[from] !== top || pinned[from]) continue;
        for (let to = 0; to < G; to++) {
          if (groups[to].length !== top - 1 || pinned[to]) continue;
          const { cf, ct, delta } = priceMove(a, to);
          if (delta < -1e-9) { applyMove(a, to, cf, ct); improved = true; break; }
        }
        if (improved) break;
      }
    }
    if (!improved) break;
  }
  return { assign: Int16Array.from(assign), cost: current };
}

/* ── Facts and report ─────────────────────────────────────────────────────────────────────────── */

function emptyFacts(): BalanceFacts {
  return { departmentPairs: 0, divisionPairs: 0, unitMinorityGroups: 0, seniorHeavyGroups: 0, noSeniorGroups: 0, mbtiSameTypePairs: 0, mbtiTripleGroups: 0, mbtiMissingPole: 0, roleCoverage: 0, peopleWithoutInterest: 0, wantsMet: 0, wantsTotal: 0, coordMet: 0, coordTotal: 0, roommatePairs: 0 };
}

function factsOf(c: Compiled, lists: number[][]): BalanceFacts {
  const f = emptyFacts();
  const s = c.scratch;
  for (const members of lists) {
    let seniors = 0, known = 0, minority = 0;
    const ones = [0, 0, 0, 0];
    const roleSeen = new Set<number>();
    const typeCount = new Map<number, number>();
    for (const i of members) {
      if (c.dept[i] >= 0) { f.departmentPairs += s.dept[c.dept[i]]; s.dept[c.dept[i]]++; }
      if (c.div[i] >= 0) { f.divisionPairs += s.div[c.div[i]]; s.div[c.div[i]]++; }
      if (c.seniorFlag[i]) seniors++;
      if (c.unitOf[i] >= 0 && c.unitOf[i] !== c.largestUnit) minority++;
      if (c.mbtiType[i] >= 0) {
        known++;
        typeCount.set(c.mbtiType[i], (typeCount.get(c.mbtiType[i]) ?? 0) + 1);
        for (let k = 0; k < 4; k++) ones[k] += c.poles[i * 4 + k];
      }
      for (const role of c.roleVals[i]) roleSeen.add(role);
      for (const token of c.tokens[i]) s.token[token]++;
      s.mark[i] = 1;
    }
    if (seniors >= 2) f.seniorHeavyGroups++;
    if (seniors === 0) f.noSeniorGroups++;
    if (minority >= 2) f.unitMinorityGroups++;
    for (const times of typeCount.values()) { f.mbtiSameTypePairs += (times * (times - 1)) / 2; if (times >= 3) f.mbtiTripleGroups++; }
    if (known >= 3) for (let k = 0; k < 4; k++) {
      if (ones[k] === 0 && c.poleShare[k] >= 0.2) f.mbtiMissingPole++;
      if (ones[k] === known && c.poleShare[k] <= 0.8) f.mbtiMissingPole++;
    }
    f.roleCoverage += roleSeen.size;
    for (const i of members) {
      if (c.tokens[i].length) {
        // Genre alone does not count here: a shared hobby or activity (weight 1) is the bar.
        let shared = 0;
        for (const token of c.tokens[i]) if (s.token[token] >= 2 && c.tokenWeight[token] >= 1) shared++;
        if (!shared) f.peopleWithoutInterest++;
      }
      if (c.wants[i].length) { f.wantsTotal++; if (c.wants[i].some(other => s.mark[other])) f.wantsMet++; }
      const target = c.coord[i];
      if (target >= 0) { f.coordTotal++; if (s.dept[target] - (c.dept[i] === target ? 1 : 0) >= 1) f.coordMet++; }
      for (const other of c.roommates[i]) if (other > i && s.mark[other]) f.roommatePairs++;
    }
    for (const i of members) {
      if (c.dept[i] >= 0) s.dept[c.dept[i]] = 0;
      if (c.div[i] >= 0) s.div[c.div[i]] = 0;
      for (const token of c.tokens[i]) s.token[token] = 0;
      s.mark[i] = 0;
    }
  }
  f.roleCoverage = lists.length ? f.roleCoverage / lists.length : 0;
  return f;
}

function scaleFacts(sum: BalanceFacts, times: number): BalanceFacts {
  const out = emptyFacts();
  for (const key of Object.keys(out) as (keyof BalanceFacts)[]) out[key] = times ? sum[key] / times : 0;
  return out;
}
function addFacts(into: BalanceFacts, add: BalanceFacts) {
  for (const key of Object.keys(into) as (keyof BalanceFacts)[]) into[key] += add[key];
}

function prepare(input: BalanceInput): Setup {
  const people = input.people;
  const n = people.length;
  const { minSize, maxSize } = checkedSizes(input);
  if (new Set(people.map(person => person.id)).size !== n) throw new BalanceError("Ada orang dengan id yang sama.");
  const c = compile(people);
  const { count, sizes: plain, warnings } = groupSizes(n, { groupCount: input.groupCount, minSize, maxSize });
  const lock = new Int16Array(n).fill(-1);
  const lockedPerGroup = new Array<number>(count).fill(0);
  const indexOf = new Map(people.map((person, index) => [person.id, index] as const));
  for (const [id, number] of Object.entries(input.locks ?? {})) {
    const at = indexOf.get(id);
    if (at === undefined) throw new BalanceError("Ada orang terkunci yang tidak ada di daftar.");
    if (!Number.isInteger(number) || number < 1 || number > count) throw new BalanceError(`Kelompok ${number} tidak ada: nomor 1–${count}.`);
    lock[at] = number - 1; lockedPerGroup[number - 1]++;
  }
  const sizes = count ? layoutSizes(count, n, lockedPerGroup) : plain;
  sizes.forEach((size, g) => { if (lockedPerGroup[g] > size) throw new BalanceError(`Kelompok ${g + 1} punya ${lockedPerGroup[g]} orang terkunci, lebih dari ukurannya (${size}).`); });
  const free = Array.from({ length: n }, (_, index) => index).filter(index => lock[index] < 0);
  const pinned = Uint8Array.from(lockedPerGroup, locked => (locked > 0 ? 1 : 0));

  const weights = new Float64Array(P);
  BALANCE_PARAMS.forEach((param, index) => { weights[index] = input.weights?.[param.key] ?? DEFAULT_WEIGHTS[param.key]; });
  const setup: Setup = { c, weights, sizes, lock, free, pinned, warnings, minSize, maxSize, floors: new Float64Array(P), baseline: { samples: 0, mean: new Float64Array(P), meanCost: 0, bestCost: 0, facts: emptyFacts() } };
  if (!n) return setup;

  // Random baseline: what an arbitrary split scores, respecting sizes and locks.
  const samples = Math.max(1, input.randomSamples ?? 1000);
  const rng = mulberry32(((input.seed ?? 1) * 2654435761) >>> 0);
  const sum = new Float64Array(P), sumFacts = emptyFacts();
  let sumCost = 0, bestCost = Infinity;
  const raw = new Float64Array(P);
  for (let sample = 0; sample < samples; sample++) {
    const assign = dealRandom(setup, rng);
    const lists = membersOf(assign, sizes.length);
    let cost = 0;
    for (const list of lists) { cost += evalGroup(c, weights, list, list.length, raw); for (let p = 0; p < P; p++) sum[p] += raw[p]; }
    sumCost += cost; if (cost < bestCost) bestCost = cost;
    if (sample < 200) addFacts(sumFacts, factsOf(c, lists));
  }
  setup.baseline = { samples, mean: sum.map(value => value / samples), meanCost: sumCost / samples, bestCost, facts: scaleFacts(sumFacts, Math.min(samples, 200)) };

  // What each parameter reaches when the search serves it alone: the yardstick for its 0–100 score.
  const floorRuns = Math.max(1, input.floorRestarts ?? 2), floorIterations = input.floorIterations ?? 10000;
  if (floorIterations > 0 && free.length >= 2 && sizes.length >= 2) {
    for (let p = 0; p < P; p++) {
      if (setup.baseline.mean[p] <= 1e-9) continue;
      const solo = new Float64Array(P);
      solo[p] = 1;
      const soloSetup: Setup = { ...setup, weights: solo };
      let low = Infinity;
      for (let r = 0; r < floorRuns; r++) low = Math.min(low, search(soloSetup, 9973 * (p + 1) + r * 31, floorIterations).cost);
      setup.floors[p] = Math.max(0, Math.min(low, setup.baseline.mean[p]));
    }
  }
  return setup;
}

function report(setup: Setup, assign: Int16Array, seed: number): BalanceResult {
  const { c, weights, sizes } = setup;
  const lists = membersOf(assign, sizes.length);
  const perParam = new Float64Array(P), worst = new Float64Array(P), worstAt = new Array<number>(P).fill(0);
  const groupCosts: number[] = [];
  const raw = new Float64Array(P);
  lists.forEach((list, g) => {
    groupCosts.push(evalGroup(c, weights, list, list.length, raw));
    for (let p = 0; p < P; p++) { perParam[p] += raw[p]; if (raw[p] > worst[p] + 1e-12) { worst[p] = raw[p]; worstAt[p] = g + 1; } }
  });
  const params: ParamReport[] = BALANCE_PARAMS.map((param, p) => {
    const mean = setup.baseline.mean[p], floor = setup.floors[p];
    const span = mean - floor;
    const score = mean > 1e-9 && span > 1e-9 ? Math.max(0, Math.min(100, (100 * (mean - perParam[p])) / span)) : null;
    return { key: param.key, label: param.label, hint: param.hint, weight: weights[p], cost: perParam[p], randomMean: mean, floor, score, worstGroup: worstAt[p], worstValue: worst[p] };
  });
  let weightSum = 0, scoreSum = 0;
  for (const param of params) if (param.score !== null && param.weight > 0) { weightSum += param.weight; scoreSum += param.weight * param.score; }
  return {
    seed, groups: lists.map((list, g) => ({ number: g + 1, ids: list.map(i => c.ids[i]) })), sizes: lists.map(list => list.length),
    cost: groupCosts.reduce((a, b) => a + b, 0), groupCosts, fairness: weightSum ? scoreSum / weightSum : 100,
    params, facts: factsOf(c, lists), randomFacts: setup.baseline.facts,
    random: { samples: setup.baseline.samples, meanCost: setup.baseline.meanCost, bestCost: setup.baseline.bestCost },
    warnings: setup.warnings,
  };
}

const EMPTY_RESULT = (setup: Setup, seed: number): BalanceResult => ({
  seed, groups: [], sizes: [], cost: 0, groupCosts: [], fairness: 100, params: [], facts: emptyFacts(), randomFacts: emptyFacts(),
  random: { samples: 0, meanCost: 0, bestCost: 0 }, warnings: setup.warnings,
});

/* ── Entry points ─────────────────────────────────────────────────────────────────────────────── */

function runSeed(setup: Setup, input: BalanceInput, seed: number): BalanceResult {
  if (!setup.c.n) return EMPTY_RESULT(setup, seed);
  const restarts = Math.max(1, input.restarts ?? 6);
  const iterations = Math.max(0, input.iterations ?? 40000);
  let best: { assign: Int16Array; cost: number } | null = null;
  for (let r = 0; r < restarts; r++) {
    const found = search(setup, (seed + 1) * 1_000_003 + r * 7919, iterations);
    if (!best || found.cost < best.cost - 1e-9) best = found;
  }
  return report(setup, best!.assign, seed);
}

/** One proposal for this seed (default 1). Same input and seed give the same groups. */
export function buildGroups(input: BalanceInput): BalanceResult {
  return runSeed(prepare(input), input, input.seed ?? 1);
}

/** The best of `alternatives + 1` proposals from consecutive seeds, then the others by cost. */
export function proposeGroups(input: BalanceInput, alternatives = 3): { main: BalanceResult; alternatives: BalanceResult[] } {
  const setup = prepare(input);
  const first = input.seed ?? 1;
  const all = Array.from({ length: alternatives + 1 }, (_, k) => runSeed(setup, input, first + k)).sort((a, b) => a.cost - b.cost || a.seed - b.seed);
  return { main: all[0], alternatives: all.slice(1) };
}

export type GroupCountComparison = {
  count: number;
  layout: { size: number; groups: number }[];
  main: BalanceResult;
  alternatives: BalanceResult[];
};

/**
 * One proposal per number of kelompok, to choose between them: by default every count `groupCountOptions` allows for the
 * input's minSize–maxSize, or the `counts` given. Each count gets its own random baseline and parameter floors, so the
 * 0–100 scores are comparable in meaning; raw costs are not, since more people per kelompok means more pairs.
 */
export function compareGroupCounts(input: BalanceInput, options: { counts?: readonly number[]; alternatives?: number } = {}): GroupCountComparison[] {
  const counts = options.counts ?? groupCountOptions(input.people.length, checkedSizes(input)).map(option => option.count);
  return counts.map(count => {
    const { main, alternatives } = proposeGroups({ ...input, groupCount: count }, options.alternatives ?? 0);
    return { count, layout: sizeLayout(main.sizes), main, alternatives };
  });
}

/** Prices a split somebody already made (for example the current kelompok), with the same report. */
export function evaluateGroups(input: BalanceInput, groups: readonly (readonly string[])[]): BalanceResult {
  const setup = prepare({ ...input, groupCount: groups.length });
  const indexOf = new Map(input.people.map((person, index) => [person.id, index] as const));
  const assign = new Int16Array(input.people.length).fill(-1);
  groups.forEach((ids, g) => ids.forEach(id => {
    const at = indexOf.get(id);
    if (at === undefined) throw new BalanceError("Ada anggota yang tidak ada di daftar.");
    if (assign[at] >= 0) throw new BalanceError("Satu orang hanya boleh di satu kelompok.");
    assign[at] = g;
  }));
  if (assign.some(g => g < 0)) throw new BalanceError("Ada orang yang belum masuk kelompok.");
  setup.sizes = groups.map(ids => ids.length);
  return report(setup, assign, input.seed ?? 1);
}

/* ── Group profile (for the sheet) ────────────────────────────────────────────────────────────── */

export type GroupProfile = {
  size: number;
  units: Record<string, number>;
  levels: Record<BalanceLevel, number>;
  departments: number;
  divisions: number;
  mbtiKnown: number;
  mbtiUnknown: number;
  poles: Record<"E" | "I" | "S" | "N" | "T" | "F" | "J" | "P", number>;
  types: string[];
  roles: number;
  answered: number;
};

export function profileGroup(people: readonly BalancePerson[], ids: readonly string[]): GroupProfile {
  const byId = new Map(people.map(person => [person.id, person] as const));
  const members = ids.map(id => byId.get(id)).filter((person): person is BalancePerson => !!person);
  const profile: GroupProfile = {
    size: members.length, units: {}, levels: { pimpinan: 0, senior: 0, madya: 0, magang: 0, harian: 0 }, departments: 0, divisions: 0,
    mbtiKnown: 0, mbtiUnknown: 0, poles: { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 }, types: [], roles: 0, answered: 0,
  };
  const depts = new Set<string>(), divs = new Set<string>(), roles = new Set<string>();
  for (const person of members) {
    const unit = person.unit?.trim();
    if (unit) profile.units[unit] = (profile.units[unit] ?? 0) + 1;
    if (person.level) profile.levels[person.level]++;
    if (person.department) depts.add(fold(person.department));
    if (person.division) divs.add(fold(person.division));
    const mbti = normalizeMbti(person.mbti);
    if (mbti) {
      profile.mbtiKnown++;
      for (const letter of mbti) profile.poles[letter as keyof GroupProfile["poles"]]++;
      profile.types.push(mbti);
    } else profile.mbtiUnknown++;
    if (person.answers) { profile.answered++; for (const role of person.answers.roles ?? []) roles.add(fold(role)); }
  }
  profile.departments = depts.size; profile.divisions = divs.size; profile.roles = roles.size;
  profile.types.sort();
  return profile;
}

/* ── To the Admin import ──────────────────────────────────────────────────────────────────────── */

/**
 * Tab-separated rows in the layout the Admin kelompok import reads (`parseGroupPaste`): Kelompok, Nama kelompok,
 * Nama karyawan, Koordinator. `nameOf` gives the full name Admin knows. Group names default to "Tim <nomor>" as a
 * working name; the koordinator column stays empty unless `coordinators` (kelompok number → person id) says otherwise.
 */
export function groupsToPaste(
  groups: readonly BalanceGroup[],
  nameOf: (id: string) => string,
  options: { groupNames?: Record<number, string>; coordinators?: Record<number, string> } = {},
): string {
  const clean = (text: string) => text.replace(/[\t\r\n]+/g, " ").trim();
  const rows = ["Kelompok\tNama kelompok\tNama karyawan\tKoordinator"];
  for (const group of groups) {
    const name = clean(options.groupNames?.[group.number] ?? `Tim ${group.number}`);
    for (const id of group.ids) rows.push([String(group.number), name, clean(nameOf(id)), options.coordinators?.[group.number] === id ? "ya" : ""].join("\t"));
  }
  return rows.join("\n");
}
