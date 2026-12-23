/*
 * Navigator WAM, Jejak karbon for participants (owner, 23 Dec 2026): a Navigator fills their own Jejak karbon like
 * everyone, and may also fill it for a participant who has none yet, never over an entry that is already there.
 * Four tap questions stand in for the calculator's fields (own trip, plastic bottles, phone charges; laptop hours 0),
 * so the participant's page reads the answer exactly as if they had saved it themselves.
 */
import type { CarbonTravel, OwnMode } from "@/lib/pra-wam/carbon";

/** One participant who has not filled Jejak karbon yet (only what the list shows). */
export type NavigatorCarbonPerson = { id: string; name: string; department: string; photo: string | null };

/** The page's data: who still has no entry, how many of all participants have one, and whether answers are taken. */
export type NavigatorCarbonList = {
  people: NavigatorCarbonPerson[];
  filled: number;
  total: number;
  open: boolean;
  storage: "ok" | "waiting";
};

/** Question 1: the calculator's own choices. "rombongan" is the group trip (no own trip), the others its OWN_MODES. */
export type NavigatorTravel = "rombongan" | OwnMode;
export const NAVIGATOR_TRAVEL: readonly NavigatorTravel[] = ["rombongan", "mobil", "motor", "kereta", "lainnya"];

/**
 * Question 2, how far (one way), as bands a participant can answer without a map. Each band is kept as one
 * number of km for the calculator:
 *   "Di bawah 5 km"     → 3 km
 *   "5 sampai 15 km"    → 10 km
 *   "15 sampai 30 km"   → 22 km
 *   "Lebih dari 30 km"  → 40 km (a modest guess, so a far trip is never overstated)
 */
export type NavigatorDistance = "lt5" | "5to15" | "15to30" | "gt30";
export const NAVIGATOR_DISTANCE: readonly NavigatorDistance[] = ["lt5", "5to15", "15to30", "gt30"];
export const DISTANCE_KM: Record<NavigatorDistance, number> = { lt5: 3, "5to15": 10, "15to30": 22, gt30: 40 };

/** Question 3: plastic bottles today; "3 atau lebih" counts as 3. */
export const NAVIGATOR_BOTTLES: readonly number[] = [0, 1, 2, 3];
/** Question 4: phone charges; "2 atau lebih" counts as 2. */
export const NAVIGATOR_CHARGES: readonly number[] = [0, 1, 2];

/** The asked trip needs a distance (a counted vehicle); the group trip and "Lainnya" do not. */
export const needsDistance = (travel: NavigatorTravel | null) => travel === "mobil" || travel === "motor" || travel === "kereta";

export type NavigatorCarbonDraft = { travel: NavigatorTravel | null; distance: NavigatorDistance | null; bottles: number | null; charges: number | null };
export const EMPTY_NAVIGATOR_DRAFT: NavigatorCarbonDraft = { travel: null, distance: null, bottles: null, charges: null };

/** Every question answered (the distance only when the trip needs it). */
export const draftComplete = (draft: NavigatorCarbonDraft) =>
  draft.travel !== null && draft.bottles !== null && draft.charges !== null && (!needsDistance(draft.travel) || draft.distance !== null);

/**
 * The calculator's answer from the four taps (what PUT /karbon would take: carbonAnswerInputSchema). An own trip
 * needs a place to start from; `from` is that label ("Rumah"), the round trip is assumed, laptop hours are 0.
 * Null while a question is open.
 */
export function answerFromDraft(draft: NavigatorCarbonDraft, from: string): Omit<CarbonTravel, "answeredAt"> | null {
  if (!draftComplete(draft) || draft.travel === null) return null;
  const own = draft.travel === "rombongan" ? null
    : { from, mode: draft.travel, km: draft.travel === "lainnya" || !draft.distance ? 0 : DISTANCE_KM[draft.distance], roundTrip: true };
  return { own, bottles: draft.bottles ?? 0, laptopHours: 0, phoneCharges: draft.charges ?? 0 };
}
