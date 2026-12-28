import { dealAwardSeats, type AwardAdminData, type AwardSeat, type AwardTable, type DealPerson } from "./award-seating";

/*
 * Sample Award Night plan for /dev-preview only: 59 invented guests (six kelompok of 9 or 10 with two
 * BOD among them, and one guest without a kelompok), dealt by
 * dealAwardSeats the same way "Bagikan otomatis" deals the real guests. Every name here is made up.
 */
const FIRST = ["Rani", "Bima", "Sekar", "Dimas", "Laras", "Yoga", "Putri", "Arya", "Wulan", "Bayu", "Citra", "Fajar", "Gita", "Hana", "Indra",
  "Jihan", "Kevin", "Lintang", "Maya", "Nanda", "Oki", "Prita", "Raka", "Salsa", "Tegar", "Umi", "Vino", "Winda", "Yuda", "Zahra"];
const LAST = ["Pratama", "Lestari", "Wibowo", "Anggraini"];
const GROUPS = [["g1", "OPUS"], ["g2", "HAIKU"], ["g3", "CARBON"], ["g4", "NEON"], ["g5", "ASTRA"], ["g6", "LUNA"]] as const;
const SIZES = [10, 10, 9, 9, 10, 10];
/** The kelompok (by place in GROUPS) with a BOD as its first member. */
const BOD_IN = [0, 1];

type SamplePerson = DealPerson & { department: string; group: string };

function samplePeople(): SamplePerson[] {
  const people: SamplePerson[] = [];
  let n = 0;
  const nameOf = () => { const name = `${FIRST[n % FIRST.length]} ${LAST[Math.floor(n / FIRST.length) % LAST.length]}`; n += 1; return name; };
  GROUPS.forEach(([id, label], g) => {
    for (let i = 0; i < SIZES[g]; i += 1) {
      const bod = i === 0 && BOD_IN.includes(g);
      people.push({ id: `${id}-${i + 1}`, name: nameOf(), groupId: id, bod, department: bod ? "BOD" : ["CRE", "OPS", "FIN", "MKT"][i % 4], group: label });
    }
  });
  people.push({ id: "tamu-1", name: nameOf(), groupId: null, bod: false, department: "CRE", group: "" });
  return people;
}

/** The plan as stored: the BOD's table, then one per kelompok, labelled with its name, and the seats. */
export function sampleAwardPlan(): { tables: AwardTable[]; seats: AwardSeat[]; names: Map<string, { name: string }>; people: SamplePerson[] } {
  const people = samplePeople();
  const groupName = new Map<string, string>(GROUPS.map(([id, label]) => [id, label]));
  const dealt = dealAwardSeats(people, { groupOrder: GROUPS.map(([id]) => id) });
  const tables = dealt.map((table, i) => ({ number: table.number, zone: table.zone, sort: i, label: table.zone === "depan" ? "BOD" : groupName.get(table.groupId ?? "") ?? "" }));
  const seats = dealt.flatMap(table => table.members.map(member => ({ employeeId: member.id, tableNumber: table.number, seat: member.seat })));
  return { tables, seats, names: new Map(people.map(person => [person.id, { name: person.name }])), people };
}

/** Admin WAM's view of the same plan; `kosong` gives no tables, everyone unseated. */
export function sampleAwardAdmin(empty = false, migrated = true): AwardAdminData {
  const { tables, seats, people } = sampleAwardPlan();
  const byId = new Map(people.map(person => [person.id, person]));
  const person = (id: string) => { const p = byId.get(id)!; return { employeeId: p.id, name: p.name, department: p.department, group: p.group, bod: p.bod }; };
  if (empty || !migrated) return { migrated, tables: [], unseated: migrated ? people.map(p => person(p.id)) : [], guests: people.length };
  return {
    migrated, guests: people.length, unseated: [],
    tables: tables.map(table => ({ ...table, seats: seats.filter(seat => seat.tableNumber === table.number).sort((a, b) => a.seat - b.seat).map(seat => ({ ...person(seat.employeeId), seat: seat.seat })) })),
  };
}

/** The sample viewer: the second member of HAIKU. */
export const SAMPLE_AWARD_VIEWER = "g2-2";
