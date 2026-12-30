import type { CardSummary } from "@/lib/pra-wam/card-face";
import type { RoomPerson } from "./types";
import { roommateHabits } from "./sekamar";
import { roommateAnswers, type RoommateView } from "./peserta/roommate";

/*
 * Made-up roommate profiles for Mode demo and the dev-preview (the repo is public): every answer is an
 * "Contoh ...". The first roommate has filled the questionnaire, the second has not (the empty state).
 */

/** A made-up card (number 000) with a picture that ships with the app. */
export const sampleCard: CardSummary = {
  name: "Marie Curie", kind: "Ahli Siasat", tier: "Rare",
  face: {
    serial: 0, trial: false, character: { name: "Ahli Siasat", class: "Ahli Siasat", image: null }, tier: { key: "rare", name: "Rare", color: "#449DFF", sort: 2 },
    background: { image: null }, stickers: [], figure: { name: "Marie Curie", image: "/figur/marie-curie.webp", legend: false }, colors: ["#3A6FBF", "#1B2C66"],
  },
};

const ANSWERS = [
  { key: "17", prompt: "Kamu paling suka ngapain di luar kerjaan?", lines: ["Musik", "Kuliner & masak", "Traveling"] },
  { key: "18", prompt: "Lebih spesifiknya? Atau topik yang bikin kamu betah ngobrol berjam-jam.", lines: ["Contoh: kopi manual brew dan film lawas"] },
  { key: "20", prompt: "Di acara kelompok, kamu paling nyaman di mana?", lines: ["Kelompok kecil"] },
  { key: "21", prompt: "Aktivitas bareng yang paling kamu nikmati?", lines: ["Kuliner", "Santai tanpa agenda"] },
  { key: "21b", prompt: "Makanan atau camilan yang paling kamu suka, apa pun itu?", lines: ["Contoh: martabak manis dan es kopi susu"] },
  { key: "22", prompt: "Satu hal tentang kamu yang jarang diketahui orang kantor?", lines: ["Contoh: pernah ikut lomba memasak tingkat kota"] },
  { key: "37", prompt: "Lagu yang selalu bikin kamu semangat?", lines: ["Contoh: judul lagu dan penyanyi rekaan"] },
  { key: "E7", prompt: "Satu keahlianmu yang mungkin belum diketahui departemen lain, dan boleh mereka mintai tolong?", lines: ["Contoh: rumus Excel dan edit video sederhana"] },
];

const HABITS = [
  { key: "7", lines: ["22.00–24.00"] }, { key: "8", lines: ["05.00–06.30"] }, { key: "9", lines: ["Pakai penutup mata", "Gampang terbangun"] },
  { key: "10", lines: ["Sedang"] }, { key: "11", lines: ["Tidak merokok, tidak keberatan"] },
];

/** The sample profile of a roommate: the one at an even place has filled in, the next has not. */
export function sampleRoommate(person: RoomPerson & { photo?: string | null }, index = 0): RoommateView {
  const base = { id: person.id, name: person.name, department: person.department, photo: person.photo ?? null };
  if (index % 2 === 1) return { person: base, mbti: "ISTJ", card: null, answers: [], habits: [], filled: false };
  return { person: base, mbti: "ENFP", card: sampleCard, answers: roommateAnswers(ANSWERS), habits: roommateHabits(HABITS), filled: true };
}
