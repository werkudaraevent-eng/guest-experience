/*
 * Data teman (pemilik, 30 Des 2026: "teman sekamar bisa tau mbti dan kusioner ... di ai nya juga bisa tanya2 tentang teman
 * yang lain ... yang bisa di publish saja"). The one list of what a colleague may know about another: the MBTI type and the
 * answers to these questions. The roommate sheet (Kamar) and Moxy both read it, and nothing outside it reaches either.
 * The questionnaire's character card (owner, 30 Des 2026: "kartu tokoh yang ada di prawam di ambil sebagai tokoh yang melekat")
 * is part of a colleague too: the tokoh, its type and level, as the Rekan gallery already shows them.
 * It only narrows: an answer also has to be marked `rekan` ("Rekan bisa lihat ini") now and when it was given
 * (answerLevel, src/lib/server/pra-wam/colleagues.ts), so opening a question in Admin does not publish it here.
 * Adding a key is the owner's decision. Pure.
 */

/** Question keys of the kuesioner, in the order they are shown. */
export const PUBLISHED_ANSWER_KEYS: readonly string[] = [
  "17", // suka ngapain di luar kerja
  "18", // topik yang bikin betah ngobrol
  "20", // paling nyaman di mana di acara kelompok
  "21", // aktivitas bareng yang dinikmati
  "21b", // makanan atau camilan yang disuka
  "22", // hal yang jarang diketahui orang kantor
  "37", // genre musik
  "q2p09mu", // satu lagu untuk diputar di WAM
  "E7", // keahlian yang belum diketahui
];

const published = new Set(PUBLISHED_ANSWER_KEYS);
export const isPublishedAnswer = (key: string): boolean => published.has(key);

/** The character card in words: `about` is the app's own sentence on who the tokoh was. */
export type TemanTokoh = { name: string; kind: string; tier: string; about: string | null };
/** A colleague as Moxy may describe them: `fullName` only finds them, it is never part of an answer. */
export type Teman = { name: string; fullName: string; department: string; me: boolean; mbti: string | null; /** Peran di tim, as Kartu tokoh and Kelompokku show it. */ role: string | null; tokoh: TemanTokoh | null; answers: { label: string; lines: string[] }[] };
export const TEMAN_SCOPES = ["semua", "kelompokku", "sekamar"] as const;
export type TemanScope = (typeof TEMAN_SCOPES)[number];
export type TemanFilter = { nama?: string; departemen?: string; mbti?: string; peran?: string; tokoh?: string; kata?: string };

/** With more people than this, only names, MBTI, team role and tokoh go out unless a word was searched. */
export const TEMAN_DETAIL_MAX = 10;
const TITLES = new Set(["pak", "bu", "bapak", "ibu", "mas", "mbak", "kak"]);
const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** What the tool `teman` answers: rebuilt field by field, so nothing else a row carries goes out. */
export function temanResult(rows: readonly Teman[], filter: TemanFilter) {
  const names = words(filter.nama ?? "").filter(word => !TITLES.has(word));
  const department = (filter.departemen ?? "").trim().toLowerCase();
  const mbti = (filter.mbti ?? "").trim().toUpperCase();
  const role = (filter.peran ?? "").trim().toLowerCase();
  const tokoh = words(filter.tokoh ?? "");
  const search = (filter.kata ?? "").toLowerCase().split(",").map(word => word.trim()).filter(Boolean);
  const matching = (row: Teman) => row.answers.filter(answer => search.some(word => `${answer.label} ${answer.lines.join(" ")}`.toLowerCase().includes(word)));
  const picked = rows.filter(row => {
    const own = words(`${row.name} ${row.fullName}`);
    const card = row.tokoh ? words(`${row.tokoh.name} ${row.tokoh.kind} ${row.tokoh.tier}`) : [];
    return names.every(word => own.some(part => part.startsWith(word)))
      && (!department || row.department.toLowerCase().includes(department))
      && (!mbti || (row.mbti ?? "").includes(mbti))
      && (!role || (row.role ?? "").toLowerCase().includes(role))
      && tokoh.every(word => card.some(part => part.startsWith(word)))
      && (!search.length || matching(row).length > 0);
  });
  const detail = picked.length <= TEMAN_DETAIL_MAX;
  return {
    jumlah: picked.length,
    teman: picked.map(row => {
      const answers = search.length ? matching(row) : detail ? row.answers : null;
      return {
        nama: row.name, departemen: row.department || null, saya: row.me || undefined, mbti: row.mbti, peranTim: row.role,
        tokoh: row.tokoh && { nama: row.tokoh.name, tipe: row.tokoh.kind || null, tingkat: row.tokoh.tier, tentang: (detail && row.tokoh.about) || undefined },
        jawaban: answers ? answers.map(answer => `${answer.label}: ${answer.lines.join(", ")}`) : undefined,
      };
    }),
    ...(detail || search.length ? {} : { catatan: "Terlalu banyak orang untuk menampilkan jawabannya. Sebut nama atau kata yang dicari." }),
  };
}
