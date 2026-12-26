/** How often a photo may be looked at whole: once on the easy boards, twice from 6 × 6 (pemilik, 26 Des 2026). */
export const peeksFor = (grid: number): number => (grid >= 6 ? 2 : 1);

const memory = new Map<string, number>();
const keyOf = (sessionId: string, level: number) => `mw-gts-intip:${sessionId}:${level}`;

/** Peeks used on this phone, so leaving a level and coming back does not give them again. */
export function peeksUsed(sessionId: string, level: number): number {
  const key = keyOf(sessionId, level);
  try { return Number(window.localStorage.getItem(key)) || memory.get(key) || 0; } catch { return memory.get(key) ?? 0; }
}

export function savePeeks(sessionId: string, level: number, used: number): void {
  const key = keyOf(sessionId, level);
  memory.set(key, used);
  try { window.localStorage.setItem(key, String(used)); } catch { /* blocked storage: this visit only */ }
}
