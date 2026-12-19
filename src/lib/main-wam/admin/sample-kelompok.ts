import type { MwGroup } from "../types";
import type { AdminPerson } from "./people";

/*
 * Sample data of Admin and Panitia -> Kelompok, for dev-preview and tests only: 64 made-up people (60 in
 * 6 kelompok of 10, four with none / Intern) laid out like the agreed WAM 2026 structure, using the
 * agreed place names. Names are invented and end in "Contoh".
 */

const FIRST_NAMES = [
  "Ajeng", "Bagas", "Citra", "Danu", "Eka", "Farah", "Galuh", "Hendra", "Intan", "Joko", "Kirana", "Laras", "Mulya", "Nadia", "Oka", "Prita", "Qori", "Rendi", "Salsa", "Tegar",
  "Utari", "Vino", "Wulan", "Xena", "Yudi", "Zahra", "Adit", "Bella", "Candra", "Dian", "Elok", "Fikri", "Gita", "Hilman", "Indra", "Jelita", "Kevin", "Lutfi", "Mira", "Naufal",
  "Olive", "Pandu", "Rara", "Satria", "Tiara", "Ulfa", "Vera", "Wisnu", "Yoan", "Zaki", "Alya", "Bayu", "Cahya", "Dwi", "Erlan", "Fani", "Gilang", "Hesti", "Ilham", "Juwita",
  "Ulin", "Vita", "Wahyu", "Yasmin",
];
const DEPARTMENTS = ["Sales & Marketing", "CoE", "HRGA", "Finance", "Art & Creative Support", "Operations", "Production", "Procurement", "Legal"];

const GROUP_NAMES = ["Paralayang", "Jodipan", "Tugu", "Kayutangan", "Cangar", "Coban Rondo"];
/** Sizes of the 6 kelompok of 60 people (agreed WAM 2026 layout: 6 x 10). */
const SIZES = [10, 10, 10, 10, 10, 10];

export const kelompokPersonId = (index: number) => `00000000-0000-4000-8701-${String(index + 1).padStart(12, "0")}`;
export const kelompokGroupId = (number: number) => `00000000-0000-4000-8702-${String(number).padStart(12, "0")}`;

/** Everyone active, by full name as Admin lists them. */
export const sampleKelompokPeople: AdminPerson[] = FIRST_NAMES.map((first, index) => ({
  id: kelompokPersonId(index), fullName: `${first} Contoh`, name: first, department: DEPARTMENTS[index % DEPARTMENTS.length],
}));

/** The 6 kelompok: 60 members (10 each), nobody leads yet. */
export function sampleKelompok(): MwGroup[] {
  let at = 0;
  return GROUP_NAMES.map((name, index) => {
    const members = Array.from({ length: SIZES[index] }, () => ({ employeeId: kelompokPersonId(at++), coordinator: false }));
    return { id: kelompokGroupId(index + 1), number: index + 1, name, sort: index + 1, members };
  });
}

/** Four kelompok with a koordinator, or one of 8 and one of 12 for the states that warn. */
export function sampleKelompokVariant(kind: "koordinator" | "ukuran"): MwGroup[] {
  const groups = sampleKelompok();
  if (kind === "koordinator") {
    return groups.map((group, index) => (index < 4 ? { ...group, members: group.members.map((member, position) => ({ ...member, coordinator: position === 1 })) } : group));
  }
  // Kelompok 2 (Jodipan) gives two people to kelompok 5 (Cangar): 8 and 12.
  const moved = groups[1].members.slice(0, 2);
  return groups.map(group => group.number === 2 ? { ...group, members: group.members.slice(2) } : group.number === 5 ? { ...group, members: [...group.members, ...moved] } : group);
}
