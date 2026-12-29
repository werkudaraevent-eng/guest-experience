import "server-only";
import { cache } from "react";
import { HOTEL_DEFAULT, type MapCenter } from "@/lib/main-wam/peta/geo";
import { participantPlaces, type PlacedPlace } from "@/lib/main-wam/peta/places";
import { resolvePeta, seedPlaces, type PetaData } from "@/lib/main-wam/peta/resolve";
import { shownCenterRow, shownPlaceRows } from "./store";

/*
 * What the participant's map reads (KONTRAK 47). The tables when they are there, the bundled places while they are not
 * (or are empty), and the bundled places again when the database does not answer: the map is never an error page.
 * Cached per request: Beranda's card, the map and Detail sesi may all ask in one render.
 */

export const loadPeta = cache(async (): Promise<PetaData> => {
  try {
    const [places, center] = await Promise.all([shownPlaceRows(), shownCenterRow()]);
    return resolvePeta({ placeRows: places.data, placesMigrated: places.migrated, centerRow: center.data, centerMigrated: center.migrated });
  } catch (error) {
    console.warn("main-wam peta: memakai tempat bawaan karena database tidak menjawab", error instanceof Error ? error.message : error);
    return { places: seedPlaces(), center: { ...HOTEL_DEFAULT }, migrated: false, seeded: true };
  }
});

/** What the screen of a participant gets: the centre and the places that may be shown, nearest first. */
export type PetaForParticipant = { center: MapCenter; places: PlacedPlace[] };

export async function loadPetaForParticipant(): Promise<PetaForParticipant> {
  const data = await loadPeta();
  return { center: data.center, places: participantPlaces(data.places, data.center) };
}
