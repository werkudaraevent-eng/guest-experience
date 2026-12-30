import type { BingoCategory } from "./bingo";
import type { WahanaTierName } from "./wahana";

/*
 * D.O.S.E for the two games outdoors: BNS DOSE Experience and The Time Bank Race. The saved data keeps its own words
 * (a square's category, a ride's tier); the screens show the feeling each one stands for. Pure.
 */
export type DoseKey = "dopamine" | "oxytocin" | "serotonin" | "endorphin";
export type Dose = { key: DoseKey; name: string; feel: string };

export const DOSE: readonly Dose[] = [
  { key: "dopamine", name: "Dopamine", feel: "Tantangan dan menang" },
  { key: "oxytocin", name: "Oxytocin", feel: "Seru bareng teman" },
  { key: "serotonin", name: "Serotonin", feel: "Santai menikmati" },
  { key: "endorphin", name: "Endorphin", feel: "Teriak dan tertawa" },
];
const of = (key: DoseKey) => DOSE.find(dose => dose.key === key)!;

const BY_CATEGORY: Record<BingoCategory, DoseKey> = { Arcade: "dopamine", Chill: "oxytocin", Landmark: "serotonin", Rides: "endorphin" };
const BY_TIER: Record<WahanaTierName, DoseKey> = { Adrenalin: "dopamine", Seru: "oxytocin", Santai: "serotonin", Ekstrem: "endorphin" };

/** BNS Bingo Thriller has its own words for them (the event's deck, slide 45). */
const THRILLER: Record<DoseKey, string> = { dopamine: "Ekstrem dan cepat", oxytocin: "Teriak bareng tim", serotonin: "Pemandangan malam", endorphin: "Uji nyali dan gravitasi" };

/** The feelings a screen's missions or rides hold, in the order of DOSE. */
export const dosesIn = (keys: Iterable<DoseKey>, thriller = false): Dose[] => {
  const held = new Set(keys);
  return DOSE.filter(dose => held.has(dose.key)).map(dose => (thriller ? { ...dose, feel: THRILLER[dose.key] } : dose));
};

export const doseOfCategory = (category: BingoCategory): Dose => of(BY_CATEGORY[category]);
export const doseOfTier = (tier: WahanaTierName): Dose => of(BY_TIER[tier]);
