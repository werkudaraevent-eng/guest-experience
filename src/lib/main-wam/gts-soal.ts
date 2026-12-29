/*
 * Which question (a spot with its photo) each person gets in Guess the Spot and Guess the Person (pemilik,
 * 28 Des 2026: "tiap orang soalnya di acak jadi tiap kursi nanti beda agar tidak ada yang nyontek"). A game has
 * a bank of easy and of hard questions; the boards up to 3 × 3 draw from the easy ones and the bigger boards
 * from the hard ones, so everyone plays the same mix for the same points. The seat in the train there decides
 * which ones, so the people around someone have others. Nothing here is random: the same person gets the same
 * questions every time, until the bank changes. A started level keeps its question (mw_gts_attempts.spot_id).
 */

/** The boards that count as hard: the ones with two peeks (peeks.ts). The levels run from 2 × 2 to 6 × 6 (pemilik, 29 Des 2026), so two are easy and three are hard. */
export const isHard = (grid: number): boolean => grid >= 4;

export type GtsPool = { easy: string[]; hard: string[] };

/** "Gerbong EKS-4 · Kursi 12C" → row 12, third column; null for anything else ("Bus 2", no seat). */
export function seatPlace(seat: string): { row: number; col: number } | null {
  const found = /kursi\s*(\d{1,3})\s*([a-f])\s*$/i.exec(seat);
  return found ? { row: Number(found[1]), col: found[2].toUpperCase().charCodeAt(0) - 65 } : null;
}

/** FNV-1a: a steady number from a text. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return value;
}

/**
 * Where in a bank of `size` questions this place starts, when everyone takes `each` in a row from there.
 * With room for it, people side by side start a whole share apart (no question in common) and the row behind
 * starts elsewhere; with a small bank they only have other questions at the same level.
 */
function startAt(place: { row: number; col: number }, size: number, each: number): number {
  const shares = Math.floor(size / each);
  if (shares < 2) return (size === 2 ? place.row + place.col : 2 * place.row + place.col) % size;
  const start = (row: number, col: number, step: number) => (row * step + (col % shares) * each) % size;
  let rowStep = 1;
  for (let step = each; step <= size - each; step += 1) {
    const starts = new Set<number>();
    for (let row = 0; row < size; row += 1) for (let col = 0; col < shares; col += 1) starts.add(start(row, col, step));
    // Every question of the bank must be in play.
    if (starts.size === size) { rowStep = step; break; }
  }
  return start(place.row, place.col, rowStep);
}

/** Each level's question for one person; a level the bank has no question left for is left out. `taken`: the levels already started. `skip`: questions this person never gets; they stay in the bank, so nobody else's questions move. */
export function assignQuestions(input: {
  sessionId: string; employeeId: string; seat: string; levels: readonly { level: number; grid: number }[]; pool: GtsPool; taken: ReadonlyMap<number, string>; skip?: readonly string[];
}): Map<number, string> {
  const { sessionId, levels, taken } = input;
  const out = new Map<number, string>();
  const used = new Set([...taken.values(), ...(input.skip ?? [])]);
  const own = hash(input.employeeId);
  const place = seatPlace(input.seat) ?? { row: own % 997, col: Math.floor(own / 997) % 4 };
  for (const hard of [false, true]) {
    const mine = levels.filter(item => isHard(item.grid) === hard).sort((a, b) => a.level - b.level);
    // By hash, not by name or date: the order in Admin says nothing about who gets what.
    const bank = [...new Set(hard ? input.pool.hard : input.pool.easy)].sort((a, b) => hash(sessionId + a) - hash(sessionId + b) || a.localeCompare(b));
    const start = bank.length ? startAt(place, bank.length, mine.length || 1) : 0;
    mine.forEach(({ level }, index) => {
      const kept = taken.get(level);
      const id = kept ?? bank.map((_, step) => bank[(start + index + step) % bank.length]).find(item => !used.has(item));
      if (!id) return;
      used.add(id);
      out.set(level, id);
    });
  }
  return out;
}
