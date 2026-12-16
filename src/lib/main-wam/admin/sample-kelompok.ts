import type { MwGroup } from "../types";
import type { AdminPerson } from "./people";

/*
 * Sample data of Admin and Panitia → Kelompok, for dev-preview and tests only: 73 made-up people (69 in
 * 11 kelompok of 6 or 7, four with none) laid out like the real event, and the real kelompok names
 * (which are place names, not people). Names are invented and end in "Contoh".
 */

const FIRST_NAMES = [
  "Ajeng", "Bagas", "Citra", "Danu", "Eka", "Farah", "Galuh", "Hendra", "Intan", "Joko", "Kirana", "Laras", "Mulya", "Nadia", "Oka", "Prita", "Qori", "Rendi", "Salsa", "Tegar",
  "Utari", "Vino", "Wulan", "Xena", "Yudi", "Zahra", "Adit", "Bella", "Candra", "Dian", "Elok", "Fikri", "Gita", "Hilman", "Indra", "Jelita", "Kevin", "Lutfi", "Mira", "Naufal",
  "Olive", "Pandu", "Rara", "Satria", "Tiara", "Ulfa", "Vera", "Wisnu", "Yoan", "Zaki", "Alya", "Bayu", "Cahya", "Dwi", "Erlan", "Fani", "Gilang", "Hesti", "Ilham", "Juwita",
  "Krisna", "Lina", "Mario", "Nisa", "Oscar", "Putra", "Retno", "Sabda", "Tantri", "Ulin", "Vita", "Wahyu", "Yasmin",
];
const DEPARTMENTS = ["Sales & Marketing", "CoE", "HRGA", "Finance", "Art & Creative Support", "Operations", "Production", "Procurement", "Legal"];

const GROUP_NAMES = ["Manalagi", "Rome Beauty", "Coban Rondo", "Kayutangan", "Songgoriti", "Jodipan", "Paralayang", "Cwie Mie", "Cangar", "Tugu", "Splendid"];
/** Sizes of the 11 kelompok of 69 people (KELOMPOK.md: three of 7 and eight of 6). */
const SIZES = [7, 6, 6, 7, 6, 6, 6, 6, 6, 7, 6];

export const kelompokPersonId = (index: number) => `00000000-0000-4000-8701-${String(index + 1).padStart(12, "0")}`;
export const kelompokGroupId = (number: number) => `00000000-0000-4000-8702-${String(number).padStart(12, "0")}`;

/** Everyone active, by full name as Admin lists them. */
export const sampleKelompokPeople: AdminPerson[] = FIRST_NAMES.map((first, index) => ({
  id: kelompokPersonId(index), fullName: `${first} Contoh`, name: first, department: DEPARTMENTS[index % DEPARTMENTS.length],
}));

/** The 11 kelompok as the database holds them today: 69 members, nobody leads yet. */
export function sampleKelompok(): MwGroup[] {
  let at = 0;
  return GROUP_NAMES.map((name, index) => {
    const members = Array.from({ length: SIZES[index] }, () => ({ employeeId: kelompokPersonId(at++), coordinator: false }));
    return { id: kelompokGroupId(index + 1), number: index + 1, name, sort: index + 1, members };
  });
}

/** Four kelompok with a koordinator, one of 4 and one of 8, for the states that warn. */
export function sampleKelompokVariant(kind: "koordinator" | "ukuran"): MwGroup[] {
  const groups = sampleKelompok();
  if (kind === "koordinator") {
    return groups.map((group, index) => (index < 4 ? { ...group, members: group.members.map((member, position) => ({ ...member, coordinator: position === 1 })) } : group));
  }
  // Kelompok 2 gives two people to kelompok 5: 4 and 8.
  const moved = groups[1].members.slice(0, 2);
  return groups.map(group => group.number === 2 ? { ...group, members: group.members.slice(2) } : group.number === 5 ? { ...group, members: [...group.members, ...moved] } : group);
}
