/** Shift of the pieces at the start, the same on the server and the phone (no hydration mismatch). On 3 × 3 a shift of 3 would only move whole rows, so the photo would be readable at once. */
const SHIFT = 3;

/** The pieces as they lie when a photo starts: `board[place]` is the piece there. None is in its own place, from 2 × 2 up. */
export function shuffleBoard(grid: number): number[] {
  const count = grid * grid;
  const shift = grid === SHIFT ? SHIFT + 1 : SHIFT;
  return Array.from({ length: count }, (_, i) => (i + shift) % count);
}
