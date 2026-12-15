import { Banknote, FerrisWheel, Hospital, Landmark, MapPin, ShoppingBag, Utensils, type LucideIcon } from "lucide-react";
import type { SVGProps } from "react";
import type { PetaCategory } from "@/lib/main-wam/peta/places";

/*
 * The icons of Peta sekitar hotel: one per category (each one says what the place is: a fork for food, a bag for shopping, a
 * hospital, banknotes for ATM and bank, a temple for worship, a wheel for sights, a pin for the rest), and the "Arah" sign
 * (Lucide 0.468 has no turn-right sign: drawn here with the same 24 px grid and stroke).
 */

export const CATEGORY_ICON: Record<PetaCategory, LucideIcon> = {
  makan: Utensils,
  belanja: ShoppingBag,
  kesehatan: Hospital,
  atm: Banknote,
  ibadah: Landmark,
  wisata: FerrisWheel,
  lainnya: MapPin,
};

/** Directions: a diamond road sign with a turning arrow. Takes the colour and size of the text it sits in. */
export function DirectionsIcon(props: SVGProps<SVGSVGElement>) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false" {...props}>
    <path d="M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41L13.7 2.71a2.41 2.41 0 0 0-3.41 0z" />
    <path d="M9 15v-3.5a1.5 1.5 0 0 1 1.5-1.5H15" />
    <path d="m13 8 2 2-2 2" />
  </svg>;
}
