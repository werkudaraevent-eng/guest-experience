import { z } from "zod";

/*
 * Night Bingo (BNS, Malam Hari 2): a board of photo missions per kelompok, 4x4 or 3x3 by the squares saved (bingoSize). Pure rules here, shared by the
 * server (src/lib/server/main-wam/bingo.ts), the screens and the tests. Tables from migration 202612190003:
 * mw_bingo_cells (16 or 9 squares), mw_bingo_submissions (one row per photo sent, status ditinjau, sah or ulangi,
 * `attempt` counted per kelompok and square) and mw_bingo_settings (id 1: AI thresholds, max_retries, quick
 * reject reasons). The Klasemen counts a square's points once per kelompok when one of its photos is "sah".
 */

export const BINGO_MIGRATION = "202612190003_main_wam_games.sql";

export type BingoCategory = "Rides" | "Arcade" | "Landmark" | "Chill";
export type BingoCellStatus = "kosong" | "ditinjau" | "sah" | "ulangi";
export type BingoSubmissionStatus = "ditinjau" | "sah" | "ulangi";

/** One square of a kelompok's board, as the participant sees it. */
export type BingoBoardCell = {
  id: string;
  row: number;
  col: number;
  category: BingoCategory;
  title: string;
  description?: string;
  /** The BNS attraction this mission is played at, with its photo; missions done anywhere have none. */
  place?: { name: string; about: string; imageUrl: string | null };
  points: number;
  status: BingoCellStatus;
  /** Photos this kelompok sent for this square. */
  attempts?: number;
  maxAttempts?: number;
  /** Why the panitia (or the AI) asked for another photo. */
  note?: string;
};

/**
 * The board of the viewer's kelompok. `mode`: nyata (saved squares), demo (Mode demo's sample, nothing is sent),
 * kosong (no squares saved yet), menunggu (the tables are not there yet).
 */
export type BingoBoard = {
  mode: "nyata" | "demo" | "kosong" | "menunggu";
  group: { id: string; number: number; name: string } | null;
  cells: BingoBoardCell[];
  maxRetries: number;
  /** The viewer may send photos (a member of a saved kelompok, storage ready). */
  canSubmit: boolean;
  hours: BingoHours;
};

/** One photo in the panitia's queue. */
export type BingoReviewItem = {
  id: string;
  group: string;
  groupNumber: number;
  cell: string;
  category: BingoCategory;
  points: number;
  status: "tinjau" | "sah";
  attempt: number;
  /** The AI's doubt, for the panitia (never shown to participants while waiting). */
  note: string | null;
  /** Where the panitia opens the photo (null in Mode demo). */
  photoUrl: string | null;
  at: string;
};

export type BingoReview = {
  mode: "nyata" | "demo" | "menunggu";
  hours: BingoHours;
  items: BingoReviewItem[];
  reasons: string[];
  /** For the TV preview: squares sah (once per kelompok and square) and kelompok playing. */
  sahCells: number;
  groups: number;
};

export const BINGO_DEFAULT_SETTINGS = { aiPass: 85, aiReview: 50, maxRetries: 5 } as const;

/** Quick reasons when mw_bingo_settings.quick_reject_reasons is empty. */
export const BINGO_DEFAULT_REASONS = [
  "Foto kurang terang, ulangi dekat lampu.",
  "Objek misi tidak terlihat jelas.",
  "Anggota kelompok tidak terlihat di foto.",
  "Foto bukan di area BNS.",
  "Foto buram, ambil ulang.",
] as const;

/** When Night Bingo is played: its session in the rundown (bingoHours on the server), or BINGO_SCHEDULE without one. */
export type BingoHours = { startsAt: string; endsAt: string };

/** Night Bingo: Rabu 6 Jan 2027 at Batu Night Spectacular. The hours only stand in when the rundown has no Night Bingo. */
export const BINGO_SCHEDULE = {
  venue: "Batu Night Spectacular",
  lat: -7.8965741,
  lng: 112.5345361,
  start: "2027-01-06T16:30:00+07:00",
  end: "2027-01-06T19:30:00+07:00",
} as const;

/** Before, during (minutes left, rounded up) or after the game. */
export function bingoTimeLeft(hours: BingoHours, now: number = Date.now()): { kind: "belum" } | { kind: "jalan"; minutes: number } | { kind: "selesai" } {
  const start = Date.parse(hours.startsAt), end = Date.parse(hours.endsAt);
  if (now < start) return { kind: "belum" };
  if (now >= end) return { kind: "selesai" };
  return { kind: "jalan", minutes: Math.max(1, Math.ceil((end - now) / 60_000)) };
}

/** Bonus points, on the board and in the Klasemen: every straight line, and all squares (owner, 26 Dec 2026). */
export const BINGO_LINE_POINTS = 100;
export const BINGO_FULL_POINTS = 500;

export type BingoLine = { id: string; name: string; squares: readonly (readonly [row: number, col: number])[] };
export type BingoSize = 3 | 4;
/** The board's side, from where its squares are: 3 when none lies outside the first three rows and columns (owner, 29 Dec 2026), else 4. */
export const bingoSize = (cells: readonly { row: number; col: number }[]): BingoSize =>
  cells.length > 0 && cells.every(cell => cell.row < 3 && cell.col < 3) ? 3 : 4;

const linesOf = (size: BingoSize): readonly BingoLine[] => {
  const side = Array.from({ length: size }, (_, i) => i);
  return [
    ...side.map(row => ({ id: `baris-${row + 1}`, name: `Baris ${row + 1}`, squares: side.map(col => [row, col] as const) })),
    ...side.map(col => ({ id: `kolom-${col + 1}`, name: `Kolom ${col + 1}`, squares: side.map(row => [row, col] as const) })),
    { id: "diagonal-1", name: "Diagonal", squares: side.map(i => [i, i] as const) },
    { id: "diagonal-2", name: "Diagonal", squares: side.map(i => [i, size - 1 - i] as const) },
  ];
};
/** Every straight line of a board: its rows, its columns and 2 diagonals. */
export const BINGO_LINES: Record<BingoSize, readonly BingoLine[]> = { 3: linesOf(3), 4: linesOf(4) };

type Square = Pick<BingoBoardCell, "row" | "col" | "status">;
export const bingoSquare = (row: number, col: number) => `${row}-${col}`;

/** The lines whose squares are all sah. */
export function bingoLines(cells: readonly Square[]): BingoLine[] {
  const sah = new Set(cells.filter(cell => cell.status === "sah").map(cell => bingoSquare(cell.row, cell.col)));
  return BINGO_LINES[bingoSize(cells)].filter(line => line.squares.every(([row, col]) => sah.has(bingoSquare(row, col))));
}
export const countBingoLines = (cells: readonly Square[]): number => bingoLines(cells).length;
export const bingoFull = (cells: readonly Square[]): boolean => cells.length === bingoSize(cells) ** 2 && cells.every(cell => cell.status === "sah");

/** The kelompok's Night Bingo points, on its board and in the Klasemen: sah squares, lines and the full board. */
export function bingoTotal(cells: readonly (Square & Pick<BingoBoardCell, "points">)[]): number {
  const squares = cells.reduce((sum, cell) => sum + (cell.status === "sah" ? cell.points : 0), 0);
  return squares + countBingoLines(cells) * BINGO_LINE_POINTS + (bingoFull(cells) ? BINGO_FULL_POINTS : 0);
}

/** The full board's mark among the lines a phone has already celebrated. */
export const BINGO_FULL_MARK = "penuh";
export const bingoMarks = (cells: readonly Square[]): string[] => [...bingoLines(cells).map(line => line.id), ...(bingoFull(cells) ? [BINGO_FULL_MARK] : [])];
export type BingoNews = { lines: BingoLine[]; full: boolean };
/** Lines (and the full board) this phone has not celebrated yet, or null. */
export function bingoNews(cells: readonly Square[], seen: readonly string[]): BingoNews | null {
  const lines = bingoLines(cells).filter(line => !seen.includes(line.id));
  const full = bingoFull(cells) && !seen.includes(BINGO_FULL_MARK);
  return lines.length || full ? { lines, full } : null;
}

/** Why a kelompok may not send another photo for this square, or null when it may. */
export function bingoSubmitBlock(cell: Pick<BingoBoardCell, "status" | "attempts">, maxRetries: number): "sah" | "ditinjau" | "habis" | null {
  if (cell.status === "sah") return "sah";
  if (cell.status === "ditinjau") return "ditinjau";
  if ((cell.attempts ?? 0) >= maxRetries) return "habis";
  return null;
}

type SubmissionLike = { cell_id: string; status: string; attempt: number | null; review_note: string | null; created_at?: string | null };

/** A square's state for one kelompok from its photos: sah if any is sah, otherwise the latest one's. */
export function cellStateOf(subs: readonly SubmissionLike[]): Pick<BingoBoardCell, "status" | "attempts" | "note"> {
  if (!subs.length) return { status: "kosong", attempts: 0 };
  const attempts = subs.reduce((max, sub) => Math.max(max, Number(sub.attempt ?? 0)), 0) || subs.length;
  if (subs.some(sub => sub.status === "sah")) return { status: "sah", attempts };
  const latest = [...subs].sort((a, b) => Number(b.attempt ?? 0) - Number(a.attempt ?? 0) || String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")))[0];
  if (latest.status === "ulangi") return { status: "ulangi", attempts, ...(latest.review_note ? { note: latest.review_note } : {}) };
  return { status: "ditinjau", attempts };
}

/* ── Photo ────────────────────────────────────────────────────────────────────────────────────── */

/** What the browser tries, widest first, each at these qualities, until the file is within `bytes`. */
export const BINGO_PHOTO_RULE = { sides: [1600, 1280], qualities: [0.82, 0.72, 0.62], bytes: 600 * 1024 } as const;
/** What the server accepts at most. */
export const BINGO_PHOTO_BYTES = 800 * 1024;

/** Where a Bingo photo lives in private storage (always chosen by the server). */
export const bingoPhotoKey = (groupId: string, cellId: string, id: string) => `main-wam/bingo/${groupId}/${cellId}/${id}.jpg`;
const KEY = /^main-wam\/bingo\/([0-9a-f-]{36})\/([0-9a-f-]{36})\/[0-9a-f-]{36}\.jpg$/;
/** The key is this kelompok's photo for this square: nobody confirms an upload into another folder. */
export function isBingoPhotoKeyOf(key: string, groupId: string, cellId: string): boolean {
  const match = KEY.exec(key);
  return !!match && match[1] === groupId && match[2] === cellId;
}

export const bingoPhotoStartSchema = z.object({
  cellId: z.uuid("Kotak Bingo tidak dikenali."),
  size: z.number().int().min(1, "Berkas kosong.").max(BINGO_PHOTO_BYTES, "Foto lebih dari 800 KB."),
}).strict();
export type BingoPhotoStart = z.infer<typeof bingoPhotoStartSchema>;

export const bingoPhotoConfirmSchema = bingoPhotoStartSchema.extend({
  key: z.string().min(1).max(240),
  token: z.string().regex(/^\d{10,13}\.[0-9a-f]{64}$/, "Unggahan tidak dikenali. Ulangi dari awal."),
}).strict();
export type BingoPhotoConfirm = z.infer<typeof bingoPhotoConfirmSchema>;

/** Panitia: sah, ulangi (with a reason), or batal (take an approval back to the queue). */
export const bingoReviewSchema = z.object({
  action: z.enum(["sah", "ulangi", "batal"]),
  reason: z.string().trim().max(200, "Alasan terlalu panjang.").optional(),
}).strict().refine(value => value.action !== "ulangi" || !!value.reason, { message: "Pilih alasan.", path: ["reason"] });
export type BingoReviewInput = z.infer<typeof bingoReviewSchema>;
