import "server-only";
import { isFreeVenue, type FreeVenue } from "@/lib/main-wam/foto-bebas";
import { ServiceError } from "../config";

/** The place in an address (bns, jtp1), or 404. */
export function venueOf(value: string): FreeVenue {
  if (!isFreeVenue(value)) throw new ServiceError(404, "Tempat tidak ditemukan.");
  return value;
}
