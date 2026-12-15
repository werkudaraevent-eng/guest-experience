import { PETA_BASE_INFO } from "./base";
import { haversineM, insideRadius, type MapCenter } from "./geo";
import { hasPanitiaNote, type PetaPlace } from "./places";
import { seedPlaces } from "./resolve";
import { PETA_SEED_TAKEN } from "./seed";

/*
 * What Admin → Peta sekitar hotel shows (KONTRAK 47), built from the rows and the centre. Pure: the server reads the tables and hands them here;
 * the preview hands the bundled places. Before the migration (or while the table is empty) the list is the bundled places, marked `seeded`.
 */

export type AdminPlace = PetaPlace & { meters: number; inside: boolean; panitiaNote: boolean };
export type AdminPeta = {
  migrated: boolean;
  /** The list is the bundled places (the table is missing or empty). */
  seeded: boolean;
  center: MapCenter;
  /** The base map is drawn around another centre than the event's now: it is out of date and must be rebuilt. */
  baseOutOfDate: boolean;
  places: AdminPlace[];
  counts: { total: number; active: number; noHours: number; noPhone: number; panitiaNotes: number; outside: number };
  sources: { places: string; base: string; takenPlaces: string; takenBase: string };
};

export const adminPlace = (place: PetaPlace, center: MapCenter): AdminPlace => ({
  ...place, meters: haversineM(center, place), inside: insideRadius(center, place), panitiaNote: hasPanitiaNote(place.note),
});

export function buildAdminPeta({ migrated, rows, center }: { migrated: boolean; rows: readonly PetaPlace[]; center: MapCenter }): AdminPeta {
  const seeded = rows.length === 0;
  const places = (seeded ? seedPlaces() : [...rows]).map(place => adminPlace(place, center))
    .sort((a, b) => a.category.localeCompare(b.category) || a.order - b.order || a.meters - b.meters);
  return {
    migrated, seeded, center,
    baseOutOfDate: haversineM(center, PETA_BASE_INFO.center) > 100,
    places,
    counts: {
      total: places.length, active: places.filter(place => place.active && place.inside).length, noHours: places.filter(place => !place.hours).length,
      noPhone: places.filter(place => !place.phone && place.category !== "atm").length, panitiaNotes: places.filter(place => place.panitiaNote).length, outside: places.filter(place => !place.inside).length,
    },
    sources: { places: "Google Maps, perlu verifikasi panitia", base: PETA_BASE_INFO.source, takenPlaces: PETA_SEED_TAKEN, takenBase: PETA_BASE_INFO.taken },
  };
}
