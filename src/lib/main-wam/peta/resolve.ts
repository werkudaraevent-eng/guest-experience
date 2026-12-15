import { HOTEL_DEFAULT, validCoordinate, type MapCenter } from "./geo";
import { normalizePlaces, type PetaPlace } from "./places";
import { PETA_SEED } from "./seed";

/*
 * What the map reads (KONTRAK 47): the places and the event's centre from the database, and the bundled seed while the
 * tables are not there yet (the migration waits for the owner) or hold no place at all. So the participant's map works
 * from the first deploy, and a migration changes nothing a participant sees until panitia change something. Pure.
 */

export const PETA_MIGRATION = "202612150005_main_wam_peta.sql";

export type PetaData = {
  places: PetaPlace[];
  center: MapCenter;
  /** The tables exist (the migration ran). */
  migrated: boolean;
  /** The places are the bundled seed, not rows of the table. */
  seeded: boolean;
};

export type PetaTables = {
  placeRows: readonly unknown[];
  /** False when the places table is missing (the reader saw a "table not found" answer). */
  placesMigrated: boolean;
  centerRow: unknown;
  centerMigrated: boolean;
};

/** The bundled places, as places. */
export const seedPlaces = (): PetaPlace[] => normalizePlaces(PETA_SEED);

/** A centre row ({name, lat, lng}) → the centre, or the hotel of the deck when the row is missing or unusable. */
export function parseCenter(row: unknown): MapCenter {
  if (!row || typeof row !== "object") return { ...HOTEL_DEFAULT };
  const raw = row as Record<string, unknown>;
  const point = { lat: Number(raw.lat), lng: Number(raw.lng) };
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : HOTEL_DEFAULT.name;
  return validCoordinate(point) && raw.lat !== null && raw.lng !== null ? { name, ...point } : { ...HOTEL_DEFAULT };
}

export function resolvePeta(tables: PetaTables): PetaData {
  const rows = tables.placesMigrated ? normalizePlaces(tables.placeRows) : [];
  const seeded = rows.length === 0;
  return {
    places: seeded ? seedPlaces() : rows,
    center: tables.centerMigrated ? parseCenter(tables.centerRow) : { ...HOTEL_DEFAULT },
    migrated: tables.placesMigrated && tables.centerMigrated,
    seeded,
  };
}
