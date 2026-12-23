/*
 * Peran di tim (prototipe "Rincian poin dan peran tim", layar C dan D, 23 Des 2026): the nine roles a
 * member can hold in their kelompok, each with one short line, and the four rumpun explained in the
 * sheet. Only the words live here; who holds which role is data (mw_group_members.team_role, migration
 * 202612230002), set in Admin WAM 2026, Kelompok. Nobody's MBTI type is ever shown or stored here.
 */

export const TEAM_ROLES = [
  "Penyusun strategi",
  "Pencetus ide",
  "Pengatur langkah",
  "Teliti soal detail",
  "Eksekutor",
  "Penyemangat",
  "Juru cerita",
  "Kreator",
  "Penengah",
] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

/** One line per role. Pencetus ide to Juru cerita come from the prototype; the other three follow its voice. */
export const TEAM_ROLE_TEXT: Record<TeamRole, string> = {
  "Penyusun strategi": "Menyusun rencana dan mencari cara tim menang.",
  "Pencetus ide": "Memunculkan ide pertama saat tim mulai mencari cara.",
  "Pengatur langkah": "Membagi tugas dan menjaga waktu tim.",
  "Teliti soal detail": "Memeriksa syarat misi sebelum dikirim.",
  Eksekutor: "Bergerak duluan dan menuntaskan tugas di lapangan.",
  Penyemangat: "Menjaga energi dan suasana tim.",
  "Juru cerita": "Merangkai momen tim jadi cerita.",
  Kreator: "Mengubah ide jadi foto, video, atau karya tim.",
  Penengah: "Menyatukan pendapat saat tim berbeda arah.",
};

/** The four rumpun of the team slide ("Kenapa kombinasi ini cocok?"), without any count per team. */
export const TEAM_RUMPUN = [
  { code: "SJ", name: "Penjaga ritme", text: "Menyusun langkah dan memastikan aturan main jalan." },
  { code: "NF", name: "Perekat tim", text: "Mengajak semua terlibat dan membaca suasana." },
  { code: "SP", name: "Penggerak aksi", text: "Cepat mencoba dan sigap beradaptasi." },
  { code: "NT", name: "Perancang strategi", text: "Melihat gambaran besar, mencari cara menang." },
] as const;

/** A stored role as one of the nine (matched without minding case or spaces), or null when empty or unknown. */
export function teamRoleOf(value: string | null | undefined): TeamRole | null {
  const word = (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!word) return null;
  return TEAM_ROLES.find(role => role.toLowerCase() === word) ?? null;
}

/** The roles held in a team, in the order of TEAM_ROLES, each once. */
export function rolesInTeam(values: readonly (string | null | undefined)[]): TeamRole[] {
  const held = new Set(values.map(teamRoleOf).filter((role): role is TeamRole => role !== null));
  return TEAM_ROLES.filter(role => held.has(role));
}
