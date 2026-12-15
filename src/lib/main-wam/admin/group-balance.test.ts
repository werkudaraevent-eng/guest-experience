import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseGroupPaste } from "./groups";
import { sampleAdminPeople } from "./sample";
import {
  BALANCE_PARAMS, BalanceError, buildGroups, compareGroupCounts, deriveLevel, evaluateGroups, groupCountOptions, groupSizes, groupsToPaste, normalizeMbti,
  profileGroup, proposeGroups, sizeLayout,
  type BalanceInput, type BalanceLevel, type BalancePerson,
} from "./group-balance";

/** Synthetic people only: no real names, types or answers anywhere in the tests. */
function lcg(seed: number) { let state = seed; return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; }; }

const DEPARTMENTS = ["Dept A", "Dept B", "Dept C", "Dept D", "Dept E", "Dept F", "Dept G", "Dept H"];
const LEVELS: BalanceLevel[] = ["pimpinan", "senior", "madya", "madya", "madya", "madya", "magang", "harian"];
const TYPES = ["INFP", "ISTJ", "ENFP", "ESTJ", "INTJ", "ISFP", "ENTP", "ESFJ", "INFJ", "ISTP", "ENFJ", "ESTP", "INTP", "ISFJ", "ENTJ", "ESFP"];
const ROLES = ["Pencetus ide", "Penyusun strategi", "Eksekutor", "Penengah", "Penyemangat", "Teliti soal detail", "Pendengar"];
const HOBBIES = ["Musik", "Game", "Traveling", "Film & series", "Baca buku", "Olahraga & outdoor"];

function makePeople(count: number, options: { mbti?: boolean; answers?: boolean; units?: boolean } = {}): BalancePerson[] {
  const rng = lcg(7);
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index}`,
    name: `Orang ${index}`,
    unit: options.units === false ? "WNS" : index % 9 === 0 ? "TEE" : "WNS",
    department: DEPARTMENTS[index % DEPARTMENTS.length],
    division: `Div ${index % 11}`,
    level: LEVELS[index % LEVELS.length],
    mbti: options.mbti === false || index % 6 === 5 ? null : TYPES[Math.floor(rng() * TYPES.length)],
    answers: options.answers === false || index % 7 === 6 ? null : {
      roles: [ROLES[Math.floor(rng() * ROLES.length)], ROLES[Math.floor(rng() * ROLES.length)]],
      comfort: ["Kelompok besar", "Kelompok kecil", "Ngobrol berdua"][Math.floor(rng() * 3)],
      fitness: ["Ringan", "Sedang", "Berat"][Math.floor(rng() * 3)],
      voice: ["Diskusi terbuka", "Kelompok kecil", "Ditulis dulu"][Math.floor(rng() * 3)],
      uncomfortable: [["Ketinggian", "Air"][Math.floor(rng() * 2)]],
      hobbies: [HOBBIES[Math.floor(rng() * HOBBIES.length)], HOBBIES[Math.floor(rng() * HOBBIES.length)]],
      activities: ["Outdoor", "Kuliner", "Diskusi"].slice(0, 1 + Math.floor(rng() * 2)),
    },
  }));
}

const FAST = { restarts: 2, iterations: 8000, randomSamples: 200, floorRestarts: 1, floorIterations: 3000 } as const;
const run = (people: BalancePerson[], extra: Partial<BalanceInput> = {}) => buildGroups({ people, seed: 3, ...FAST, ...extra });
const allIds = (result: ReturnType<typeof buildGroups>) => result.groups.flatMap(group => group.ids);

describe("ukuran kelompok", () => {
  it("69 orang jadi 14 kelompok: 13 berisi 5 dan 1 berisi 4", () => {
    const { count, sizes, warnings } = groupSizes(69);
    expect(count).toBe(14);
    expect(sizes.filter(size => size === 5)).toHaveLength(13);
    expect(sizes.filter(size => size === 4)).toHaveLength(1);
    expect(warnings).toEqual([]);
  });
  it("jumlah kelompok tetap bisa ditentukan, dan ukuran di luar 4–5 diberi peringatan", () => {
    expect(groupSizes(69, { groupCount: 15 }).sizes.sort()).toEqual([4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5]);
    expect(groupSizes(40, { groupCount: 5 }).warnings[0]).toContain("di luar 4–5");
    expect(groupSizes(0).sizes).toEqual([]);
  });
});

describe("ukuran kelompok yang dapat diatur", () => {
  const WIDE = { minSize: 5, maxSize: 7 } as const;

  it("69 orang dengan ukuran 5–7: jumlah kelompok yang mungkin dan susunannya", () => {
    const options = groupCountOptions(69, WIDE);
    expect(options.map(option => option.count)).toEqual([10, 11, 12, 13]);
    expect(options[0].layout).toEqual([{ size: 7, groups: 9 }, { size: 6, groups: 1 }]);
    expect(options[1].layout).toEqual([{ size: 7, groups: 3 }, { size: 6, groups: 8 }]);
    expect(options[2].layout).toEqual([{ size: 6, groups: 9 }, { size: 5, groups: 3 }]);
    expect(options[3].layout).toEqual([{ size: 6, groups: 4 }, { size: 5, groups: 9 }]);
    for (const option of options) {
      expect(option.sizes.reduce((a, b) => a + b, 0)).toBe(69);
      expect(Math.max(...option.sizes) - Math.min(...option.sizes)).toBeLessThanOrEqual(1);
      expect(option.mean).toBeCloseTo(69 / option.count, 9);
    }
  });
  it("tanpa jumlah kelompok, 5–7 memilih yang paling sedikit: sembilan berisi 7 dan satu berisi 6", () => {
    const { count, sizes, warnings } = groupSizes(69, WIDE);
    expect(count).toBe(10);
    expect(sizeLayout(sizes)).toEqual([{ size: 7, groups: 9 }, { size: 6, groups: 1 }]);
    expect(warnings).toEqual([]);
  });
  it("jumlah kelompok tetap: 11 dan 12 sesuai, 14 diberi peringatan di luar 5–7", () => {
    expect(sizeLayout(groupSizes(69, { ...WIDE, groupCount: 11 }).sizes)).toEqual([{ size: 7, groups: 3 }, { size: 6, groups: 8 }]);
    expect(sizeLayout(groupSizes(69, { ...WIDE, groupCount: 12 }).sizes)).toEqual([{ size: 6, groups: 9 }, { size: 5, groups: 3 }]);
    expect(groupSizes(69, { ...WIDE, groupCount: 12 }).warnings).toEqual([]);
    expect(groupSizes(69, { ...WIDE, groupCount: 14 }).warnings[0]).toContain("di luar 5–7");
    expect(groupSizes(69, { ...WIDE, groupCount: 9 }).warnings[0]).toContain("di luar 5–7");
  });
  it("bawaan tetap 4–5: 14 sampai 17 kelompok untuk 69 orang", () => {
    expect(groupCountOptions(69).map(option => option.count)).toEqual([14, 15, 16, 17]);
    expect(groupCountOptions(69, { minSize: 4, maxSize: 5 })).toEqual(groupCountOptions(69));
  });
  it("kasus pinggir: satu kelompok, dua ukuran sama, tidak ada jumlah yang cocok, dan data kosong", () => {
    expect(groupCountOptions(5, WIDE).map(option => option.sizes)).toEqual([[5]]);
    expect(groupCountOptions(7, WIDE).map(option => option.sizes)).toEqual([[7]]);
    expect(groupCountOptions(11, WIDE).map(option => option.sizes)).toEqual([[6, 5]]);
    expect(groupCountOptions(14, WIDE).map(option => option.sizes)).toEqual([[7, 7]]);
    expect(groupCountOptions(15, WIDE).map(option => option.sizes)).toEqual([[5, 5, 5]]);
    expect(groupCountOptions(8, WIDE)).toEqual([]);
    expect(groupSizes(8, WIDE).warnings[0]).toContain("di luar 5–7");
    expect(groupCountOptions(0, WIDE)).toEqual([]);
    expect(groupSizes(0, WIDE).sizes).toEqual([]);
    expect(groupCountOptions(6, { minSize: 6, maxSize: 6 }).map(option => option.count)).toEqual([1]);
  });
  it("menolak ukuran yang tidak masuk akal", () => {
    expect(() => groupSizes(20, { minSize: 0, maxSize: 5 })).toThrow(BalanceError);
    expect(() => groupSizes(20, { minSize: 6, maxSize: 5 })).toThrow(/tidak masuk akal/);
    expect(() => groupCountOptions(20, { minSize: 4.5, maxSize: 7 })).toThrow(BalanceError);
    expect(() => buildGroups({ people: makePeople(20), minSize: 7, maxSize: 5, ...FAST })).toThrow(BalanceError);
  });
  it("tiga orang dengan ukuran 5–7 jadi satu kelompok dengan peringatan", () => {
    const result = run(makePeople(3), WIDE);
    expect(result.groups).toHaveLength(1);
    expect(result.warnings[0]).toContain("di luar 5–7");
  });

  describe("pembagian 69 orang sintetis", () => {
    const people = makePeople(69);
    const LAYOUTS: Record<number, { size: number; groups: number }[]> = {
      10: [{ size: 7, groups: 9 }, { size: 6, groups: 1 }],
      11: [{ size: 7, groups: 3 }, { size: 6, groups: 8 }],
      12: [{ size: 6, groups: 9 }, { size: 5, groups: 3 }],
    };
    for (const count of [10, 11, 12]) {
      it(`${count} kelompok: tiap orang satu kelompok, ukuran 5–7, selisih paling banyak satu`, () => {
        const result = run(people, { ...WIDE, groupCount: count });
        const ids = allIds(result);
        expect(result.groups).toHaveLength(count);
        expect(ids).toHaveLength(69);
        expect(new Set(ids).size).toBe(69);
        for (const size of result.sizes) expect(size >= 5 && size <= 7).toBe(true);
        expect(Math.max(...result.sizes) - Math.min(...result.sizes)).toBeLessThanOrEqual(1);
        expect(sizeLayout(result.sizes)).toEqual(LAYOUTS[count]);
        expect(result.warnings).toEqual([]);
      });
    }
    it("tanpa jumlah kelompok: sepuluh kelompok", () => {
      const result = run(people, WIDE);
      expect(sizeLayout(result.sizes)).toEqual(LAYOUTS[10]);
    });
    it("lebih baik dari acak, tanpa tipe MBTI kembar tiga, dan department tersebar", () => {
      const result = run(people, { ...WIDE, groupCount: 11, restarts: 3, iterations: 20000 });
      expect(result.cost).toBeLessThan(result.random.meanCost * 0.6);
      expect(result.cost).toBeLessThanOrEqual(result.random.bestCost);
      expect(result.facts.mbtiTripleGroups).toBe(0);
      expect(result.facts.departmentPairs).toBeLessThan(result.randomFacts.departmentPairs * 0.25);
      expect(result.fairness).toBeGreaterThan(60);
    });
    it("sama untuk seed yang sama", () => {
      const a = run(people, { ...WIDE, groupCount: 11 }), b = run(people, { ...WIDE, groupCount: 11 });
      expect(a.groups).toEqual(b.groups);
      expect(a.cost).toBe(b.cost);
    });
    it("orang terkunci tetap, dan satu kelompok tidak bisa menampung lebih dari ukurannya", () => {
      const seven = Object.fromEntries(Array.from({ length: 7 }, (_, index) => [`p${index}`, 1]));
      const result = run(people, { ...WIDE, groupCount: 11, locks: seven });
      const where = new Map(result.groups.flatMap(group => group.ids.map(id => [id, group.number] as const)));
      for (const id of Object.keys(seven)) expect(where.get(id)).toBe(1);
      expect(result.groups[0].ids).toHaveLength(7);
      expect(() => run(people, { ...WIDE, groupCount: 11, locks: { ...seven, p7: 1 } })).toThrow(/terkunci/);
      // Only three of the eleven kelompok can hold seven; a fourth with seven locked people does not fit.
      const four = Object.fromEntries(Array.from({ length: 28 }, (_, index) => [`p${index}`, 1 + Math.floor(index / 7)]));
      expect(() => run(people, { ...WIDE, groupCount: 11, locks: four })).toThrow(/terkunci/);
      const three = Object.fromEntries(Array.from({ length: 21 }, (_, index) => [`p${index}`, 1 + Math.floor(index / 7)]));
      expect(run(people, { ...WIDE, groupCount: 11, locks: three }).sizes.slice(0, 3)).toEqual([7, 7, 7]);
    });
    it("dua orang yang harus sekelompok dikunci ke satu nomor: kelompok itu berukuran 7 di tiap seed, susunan tetap 7, 7, 7 dan 6 sebanyak delapan", () => {
      const pair = { p3: 5, p40: 5 };
      for (const seed of [1, 2, 3, 4, 5]) {
        const result = run(people, { ...WIDE, groupCount: 11, locks: pair, seed });
        const where = new Map(result.groups.flatMap(group => group.ids.map(id => [id, group.number] as const)));
        expect(where.get("p3")).toBe(5);
        expect(where.get("p40")).toBe(5);
        expect(result.groups[4].ids).toHaveLength(7);
        expect(new Set(allIds(result)).size).toBe(69);
        expect(sizeLayout(result.sizes)).toEqual(LAYOUTS[11]);
        expect(result.warnings).toEqual([]);
      }
    });
    it("kelompok yang memuat orang terkunci mempertahankan ukurannya: yang terkunci terbanyak mendapat ukuran terbesar", () => {
      const locks = { p3: 3, p40: 3, p9: 8 };
      for (const seed of [1, 2, 3, 4]) {
        const result = run(people, { ...WIDE, groupCount: 11, locks, seed });
        expect(result.sizes[2]).toBe(7);
        expect(result.sizes[7]).toBe(7);
        expect(sizeLayout(result.sizes)).toEqual(LAYOUTS[11]);
      }
    });
    it("usulan utama dan tiga alternatif dari seed berbeda, tiap pembagian valid", () => {
      const { main, alternatives } = proposeGroups({ people, ...WIDE, groupCount: 11, seed: 5, ...FAST }, 3);
      expect(alternatives).toHaveLength(3);
      expect(new Set([main.seed, ...alternatives.map(alt => alt.seed)]).size).toBe(4);
      for (const alt of alternatives) expect(alt.cost).toBeGreaterThanOrEqual(main.cost - 1e-9);
      for (const result of [main, ...alternatives]) {
        expect(new Set(allIds(result)).size).toBe(69);
        expect(sizeLayout(result.sizes)).toEqual(LAYOUTS[11]);
      }
    });
    it("penilaian pembagian yang sudah ada memakai ukuran sebenarnya tiap kelompok", () => {
      const made = run(people, { ...WIDE, groupCount: 11 });
      const again = evaluateGroups({ people, ...WIDE, seed: 3, ...FAST }, made.groups.map(group => group.ids));
      expect(again.cost).toBeCloseTo(made.cost, 6);
      expect(again.sizes).toEqual(made.sizes);
    });
    it("tempelan impor Admin memuat semua orang untuk kelompok 5–7", () => {
      const result = run(people, { ...WIDE, groupCount: 11 });
      const paste = groupsToPaste(result.groups, id => id);
      expect(paste.split("\n")).toHaveLength(70);
    });
  });

  describe("membandingkan jumlah kelompok", () => {
    it("memberi satu usulan per jumlah yang mungkin, dengan susunan yang benar", () => {
      const people = makePeople(69);
      const comparison = compareGroupCounts({ people, ...WIDE, seed: 2, ...FAST });
      expect(comparison.map(entry => entry.count)).toEqual([10, 11, 12, 13]);
      for (const entry of comparison) {
        expect(entry.main.groups).toHaveLength(entry.count);
        expect(new Set(allIds(entry.main)).size).toBe(69);
        expect(entry.alternatives).toEqual([]);
        expect(entry.layout).toEqual(sizeLayout(entry.main.sizes));
        expect(entry.main.warnings).toEqual([]);
        expect(entry.main.fairness).toBeGreaterThan(50);
      }
    });
    it("hanya jumlah yang diminta, dengan alternatif bila diminta", () => {
      const comparison = compareGroupCounts({ people: makePeople(69), ...WIDE, ...FAST }, { counts: [11, 12], alternatives: 1 });
      expect(comparison.map(entry => entry.count)).toEqual([11, 12]);
      expect(comparison.every(entry => entry.alternatives.length === 1)).toBe(true);
    });
    it("tanpa jumlah yang cocok, tidak ada usulan", () => {
      expect(compareGroupCounts({ people: makePeople(8), ...WIDE, ...FAST })).toEqual([]);
    });
    it("bawaan 4–5 membandingkan 14 sampai 17 kelompok untuk 69 orang", () => {
      const comparison = compareGroupCounts({ people: makePeople(69), ...FAST }, { counts: [14] });
      expect(sizeLayout(comparison[0].main.sizes)).toEqual([{ size: 5, groups: 13 }, { size: 4, groups: 1 }]);
    });
  });
});

describe("level dan MBTI dari data mentah", () => {
  it("menurunkan level dari jabatan dan menyebut aturannya", () => {
    expect(deriveLevel("Business Solutions Manager").level).toBe("senior");
    expect(deriveLevel("Head of Corporate Governance & Board Secretariat").level).toBe("senior");
    expect(deriveLevel("Experience & Service Innovation Lead").level).toBe("senior");
    expect(deriveLevel("Chief Executive Officer").level).toBe("pimpinan");
    expect(deriveLevel("General Manager of Takshaka").level).toBe("pimpinan");
    expect(deriveLevel("Tax Staff").level).toBe("madya");
    expect(deriveLevel("Human Resources Coordinator").level).toBe("madya");
    expect(deriveLevel("INTERNSHIP").level).toBe("magang");
    expect(deriveLevel("Daily Worker").level).toBe("harian");
    expect(deriveLevel("").rule).toContain("kosong");
    expect(deriveLevel("Tax Staff").rule.length).toBeGreaterThan(10);
  });
  it("membaca MBTI empat huruf, dan menolak yang lain", () => {
    expect(normalizeMbti(" infp ")).toBe("INFP");
    expect(normalizeMbti("ENTJ-T")).toBe("ENTJ");
    expect(normalizeMbti("XXXX")).toBeNull();
    expect(normalizeMbti("")).toBeNull();
    expect(normalizeMbti(null)).toBeNull();
  });
});

describe("aturan keras", () => {
  it("tiap orang tepat satu kelompok, ukuran 4 atau 5, selisih paling banyak satu", () => {
    for (const total of [20, 23, 37, 41]) {
      const result = run(makePeople(total));
      const ids = allIds(result);
      expect(ids).toHaveLength(total);
      expect(new Set(ids).size).toBe(total);
      for (const size of result.sizes) expect(size === 4 || size === 5).toBe(true);
      expect(Math.max(...result.sizes) - Math.min(...result.sizes)).toBeLessThanOrEqual(1);
      expect(result.warnings).toEqual([]);
    }
  });
  it("orang terkunci tetap di kelompoknya, dan ukuran tetap benar", () => {
    const people = makePeople(23);
    const locks = { p0: 1, p1: 1, p2: 1, p3: 1, p4: 1, p10: 3 };
    const result = run(people, { locks });
    const where = new Map(result.groups.flatMap(group => group.ids.map(id => [id, group.number] as const)));
    for (const [id, number] of Object.entries(locks)) expect(where.get(id)).toBe(number);
    expect(result.groups[0].ids).toHaveLength(5);
    expect(new Set(allIds(result)).size).toBe(23);
    for (const size of result.sizes) expect(size === 4 || size === 5).toBe(true);
  });
  it("menolak kunci yang tidak masuk akal", () => {
    const people = makePeople(20);
    expect(() => run(people, { locks: { p0: 9 } })).toThrow(BalanceError);
    expect(() => run(people, { locks: { nobody: 1 } })).toThrow(BalanceError);
    expect(() => run(people, { locks: { p0: 1, p1: 1, p2: 1, p3: 1, p4: 1, p5: 1 } })).toThrow(/terkunci/);
    expect(() => run([...people, { ...people[0] }])).toThrow(/id yang sama/);
  });
});

describe("hasil", () => {
  it("sama untuk seed yang sama", () => {
    const people = makePeople(30);
    const a = run(people), b = run(people);
    expect(a.groups).toEqual(b.groups);
    expect(a.cost).toBe(b.cost);
    expect(a.fairness).toBe(b.fairness);
  });
  it("lebih baik dari penugasan acak, dan semua parameter dilaporkan", () => {
    const result = run(makePeople(37));
    expect(result.cost).toBeLessThan(result.random.meanCost * 0.6);
    expect(result.cost).toBeLessThanOrEqual(result.random.bestCost);
    expect(result.fairness).toBeGreaterThan(60);
    expect(result.fairness).toBeLessThanOrEqual(100);
    expect(result.params.map(param => param.key)).toEqual(BALANCE_PARAMS.map(param => param.key));
    expect(result.random.samples).toBe(200);
    for (const param of result.params) {
      if (param.score !== null) { expect(param.score).toBeGreaterThanOrEqual(0); expect(param.score).toBeLessThanOrEqual(100); }
      expect(param.cost).toBeGreaterThanOrEqual(0);
    }
    expect(result.groupCosts.reduce((a, b) => a + b, 0)).toBeCloseTo(result.cost, 6);
  });
  it("memisahkan department yang sama bila memungkinkan (8 department x 5 orang, 8 kelompok)", () => {
    const people = makePeople(40, { mbti: false, answers: false, units: false });
    const result = run(people, { restarts: 3, iterations: 20000 });
    expect(result.facts.departmentPairs).toBe(0);
    expect(result.randomFacts.departmentPairs).toBeGreaterThan(5);
    const department = result.params.find(param => param.key === "department")!;
    expect(department.cost).toBe(0);
    expect(department.floor).toBe(0);
    expect(department.score).toBe(100);
  });
  it("skor tiap parameter memakai batas terbaik yang bisa dicapai, bukan nol", () => {
    const people = makePeople(40);
    const withFloor = run(people);
    const unit = withFloor.params.find(param => param.key === "unit")!;
    expect(unit.floor).toBeGreaterThan(0);
    expect(unit.floor).toBeLessThanOrEqual(unit.cost + 1e-9);
    expect(unit.score).toBeGreaterThan(90);
    const without = run(people, { floorIterations: 0 });
    expect(without.params.every(param => param.floor === 0)).toBe(true);
    expect(without.groups).toEqual(withFloor.groups);
  });
  it("menyebar unit kecil dan pimpinan", () => {
    const people = makePeople(45);
    const result = run(people, { restarts: 3, iterations: 20000 });
    expect(result.facts.unitMinorityGroups).toBe(0);
    expect(result.facts.seniorHeavyGroups).toBeLessThanOrEqual(result.randomFacts.seniorHeavyGroups);
  });
  it("tidak ada tiga tipe MBTI sama dalam satu kelompok", () => {
    const result = run(makePeople(40), { restarts: 3, iterations: 20000 });
    expect(result.facts.mbtiTripleGroups).toBe(0);
  });
});

describe("keinginan kenalan dan teman sekamar", () => {
  it("teman sekamar dipisah ke kelompok berbeda", () => {
    const people = makePeople(20).map((person, index, all) => ({ ...person, roommates: index % 2 === 0 ? [all[index + 1].id] : [all[index - 1].id] }));
    const result = run(people);
    expect(result.facts.roommatePairs).toBe(0);
    const where = new Map(result.groups.flatMap(group => group.ids.map(id => [id, group.number] as const)));
    for (let index = 0; index < 20; index += 2) expect(where.get(`p${index}`)).not.toBe(where.get(`p${index + 1}`));
  });
  it("tanpa data kamar, parameter sekamar tidak berpengaruh", () => {
    const result = run(makePeople(20));
    const roommate = result.params.find(param => param.key === "roommate")!;
    expect(roommate.cost).toBe(0);
    expect(roommate.score).toBeNull();
  });
  it("rekan yang ingin dikenal cenderung satu kelompok", () => {
    const base = makePeople(30);
    const people = base.map((person, index) => ({ ...person, wants: [base[(index + 7) % 30].id] }));
    const result = run(people, { restarts: 3, iterations: 20000 });
    expect(result.facts.wantsTotal).toBe(30);
    expect(result.facts.wantsMet).toBeGreaterThan(result.randomFacts.wantsMet);
  });
});

describe("kasus tepi", () => {
  it("tiga orang jadi satu kelompok berisi tiga, dengan peringatan ukuran", () => {
    const result = run(makePeople(3));
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0].ids.sort()).toEqual(["p0", "p1", "p2"]);
    expect(result.warnings[0]).toContain("di luar 4–5");
  });
  it("data kosong tidak error", () => {
    const result = run([]);
    expect(result.groups).toEqual([]);
    expect(result.fairness).toBe(100);
    expect(result.cost).toBe(0);
  });
  it("MBTI kosong semua: berjalan, tanpa tebakan", () => {
    const result = run(makePeople(30, { mbti: false }));
    expect(allIds(result)).toHaveLength(30);
    const axis = result.params.find(param => param.key === "mbtiAxis")!;
    expect(axis.cost).toBe(0);
    expect(result.facts.mbtiTripleGroups).toBe(0);
  });
  it("tanpa jawaban kuesioner sama sekali: tetap membagi dari data karyawan", () => {
    const result = run(makePeople(30, { answers: false, mbti: false }));
    expect(allIds(result)).toHaveLength(30);
    expect(result.facts.peopleWithoutInterest).toBe(0);
  });
  it("orang tanpa MBTI dan tanpa jawaban tersebar, tidak menumpuk di satu kelompok", () => {
    const result = run(makePeople(40), { restarts: 3, iterations: 20000 });
    const people = makePeople(40);
    const byId = new Map(people.map(person => [person.id, person]));
    const blanks = result.groups.map(group => group.ids.filter(id => !byId.get(id)!.mbti || !byId.get(id)!.answers).length);
    expect(Math.max(...blanks)).toBeLessThanOrEqual(3);
  });
  it("bobot nol mematikan satu parameter dari skor", () => {
    const result = run(makePeople(30), { weights: { department: 0 } });
    const department = result.params.find(param => param.key === "department")!;
    expect(department.weight).toBe(0);
  });
});

describe("alternatif dan penilaian", () => {
  it("memberi usulan utama dan tiga alternatif dari seed berbeda", () => {
    const { main, alternatives } = proposeGroups({ people: makePeople(30), seed: 5, ...FAST }, 3);
    expect(alternatives).toHaveLength(3);
    expect(new Set([main.seed, ...alternatives.map(alt => alt.seed)]).size).toBe(4);
    for (const alt of alternatives) expect(alt.cost).toBeGreaterThanOrEqual(main.cost - 1e-9);
    for (const alt of [main, ...alternatives]) expect(new Set(allIds(alt)).size).toBe(30);
  });
  it("menilai pembagian yang sudah ada dengan laporan yang sama", () => {
    const people = makePeople(20);
    const made = run(people);
    const again = evaluateGroups({ people, seed: 3, ...FAST }, made.groups.map(group => group.ids));
    expect(again.cost).toBeCloseTo(made.cost, 6);
    expect(again.facts).toEqual(made.facts);
    expect(() => evaluateGroups({ people, ...FAST }, [["p0"], ["p0"]])).toThrow(BalanceError);
    expect(() => evaluateGroups({ people, ...FAST }, [["p0", "p1"]])).toThrow(/belum masuk/);
  });
  it("profil kelompok menghitung kutub MBTI, department, dan level", () => {
    const people: BalancePerson[] = [
      { id: "a", name: "A", unit: "WNS", department: "X", division: "d1", level: "senior", mbti: "ENFP", answers: { roles: ["Eksekutor"] } },
      { id: "b", name: "B", unit: "TEE", department: "x", division: "d2", level: "madya", mbti: null, answers: null },
      { id: "c", name: "C", unit: "WNS", department: "Y", division: "d2", level: "magang", mbti: "ISTJ", answers: { roles: ["Eksekutor", "Penengah"] } },
    ];
    const profile = profileGroup(people, ["a", "b", "c"]);
    expect(profile.size).toBe(3);
    expect(profile.departments).toBe(2);
    expect(profile.divisions).toBe(2);
    expect(profile.mbtiKnown).toBe(2);
    expect(profile.mbtiUnknown).toBe(1);
    expect(profile.poles).toMatchObject({ E: 1, I: 1, S: 1, N: 1, T: 1, F: 1, J: 1, P: 1 });
    expect(profile.units).toEqual({ WNS: 2, TEE: 1 });
    expect(profile.levels).toMatchObject({ senior: 1, madya: 1, magang: 1, pimpinan: 0 });
    expect(profile.roles).toBe(2);
    expect(profile.answered).toBe(2);
  });
});

describe("ke impor Admin", () => {
  it("menghasilkan tempelan yang dibaca impor kelompok tanpa galat", () => {
    const people: BalancePerson[] = sampleAdminPeople.map((person, index) => ({ id: person.id, name: person.fullName, department: person.department, level: LEVELS[index % LEVELS.length] }));
    const result = run(people, { groupCount: 3, restarts: 1, iterations: 500, floorIterations: 0 });
    const names = new Map(sampleAdminPeople.map(person => [person.id, person.fullName]));
    const paste = groupsToPaste(result.groups, id => names.get(id)!, { coordinators: { 2: result.groups[1].ids[0] } });
    expect(paste.split("\n")[0]).toBe("Kelompok\tNama kelompok\tNama karyawan\tKoordinator");
    const parsed = parseGroupPaste(paste, { people: sampleAdminPeople, groups: [] });
    expect(parsed.rows.every(row => row.errors.length === 0)).toBe(true);
    expect(parsed.header).toBe(true);
    expect(parsed.groups.map(group => group.number)).toEqual([1, 2, 3]);
    expect(parsed.groups.map(group => group.name)).toEqual(["Tim 1", "Tim 2", "Tim 3"]);
    expect(parsed.groups[1].coordinatorId).toBe(result.groups[1].ids[0]);
    expect(parsed.groups[0].coordinatorId).toBeNull();
    result.groups.forEach((group, index) => expect(new Set(parsed.groups[index].employeeIds)).toEqual(new Set(group.ids)));
  });
  it("memberi nama kelompok sendiri dan membersihkan tab di nama", () => {
    const paste = groupsToPaste([{ number: 4, ids: ["a"] }], () => "Nama\tAneh", { groupNames: { 4: "Arjuno" } });
    expect(paste.split("\n")[1]).toBe("4\tArjuno\tNama Aneh\t");
  });
});

describe("privasi", () => {
  it("modul murni dan tanpa medan yang tidak boleh dipakai", () => {
    const source = readFileSync(new URL("./group-balance.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/^import /m);
    expect(source).not.toMatch(/supabase|fetch\(|process\.env/i);
    // The person type has no field for birthday, health, allergy, phobia or free-text answers.
    const person = source.slice(source.indexOf("export type BalancePerson"), source.indexOf("export type BalanceInput"));
    for (const word of ["birth", "lahir", "health", "kesehatan", "alergi", "allergy", "fobia", "phobia", "rokok", "phone", "email"]) expect(person.toLowerCase()).not.toContain(word);
  });
});
