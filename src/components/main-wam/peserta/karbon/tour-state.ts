import { CARBON_TOUR_KEY } from "@/lib/main-wam/peserta/carbon-training";

/*
 * Whether this phone has shown the Jejak karbon tour (KONTRAK 44), kept in localStorage like the app's other "seen" marks
 * (mw-mulai-v1, mw-momen-geser). Storage can throw or be off (private windows): then it is remembered in memory, so the tour
 * still shows once per visit and never loops, and a person who asks for it again ("Lihat tur lagi") always gets it.
 */
let memory = false;

export function tourSeen(): boolean {
  if (memory) return true;
  try { return window.localStorage.getItem(CARBON_TOUR_KEY) === "1"; } catch { return false; }
}

export function markTourSeen() {
  memory = true;
  try { window.localStorage.setItem(CARBON_TOUR_KEY, "1"); } catch { /* not kept beyond this visit */ }
}

/** "Lihat tur lagi": forget it, so the Jejak karbon screen starts the tour on its next open. */
export function resetTour() {
  memory = false;
  try { window.localStorage.removeItem(CARBON_TOUR_KEY); } catch { /* storage off: it shows by memory only */ }
}
