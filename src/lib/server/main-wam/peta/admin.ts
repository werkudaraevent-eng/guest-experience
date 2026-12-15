import "server-only";
import { randomUUID } from "node:crypto";
import { adminPlace, buildAdminPeta, type AdminPeta, type AdminPlace } from "@/lib/main-wam/peta/admin-board";
import { haversineM, insideRadius, outsideMessage, HOTEL_DEFAULT, type MapCenter } from "@/lib/main-wam/peta/geo";
import { normalizePlaces, type PetaCategory, type PetaPlace } from "@/lib/main-wam/peta/places";
import { parseCenter, PETA_MIGRATION } from "@/lib/main-wam/peta/resolve";
import { MAX_PLACES, type CenterInput, type PlaceInput, type PlaceUpdate } from "@/lib/main-wam/peta/schema";
import { ServiceError } from "../../config";
import { mwWaiting } from "../errors";
import { insertPlaceRow, readCenterRow, readPlaceRows, updatePlaceRow, upsertCenterRow, type PlaceWrite } from "./store";

/*
 * Admin WAM 2026 → Peta sekitar hotel: the places of the map (switch one on or off, change it, add one), the event's centre point
 * and where the data comes from. The caller (a route handler) already passed requireApiAdmin(). A point is refused beyond 3 km
 * from the centre with the exact words "Titik ini {x} km dari hotel, di luar batas peta". Before the migration nothing can be
 * saved ("menunggu pembaruan sistem", 503) and the page lists the bundled places read-only.
 */

export type { AdminPeta, AdminPlace } from "@/lib/main-wam/peta/admin-board";

export async function adminPeta(): Promise<AdminPeta> {
  const [placeRows, centerRow] = await Promise.all([readPlaceRows(), readCenterRow()]);
  const migrated = placeRows.migrated && centerRow.migrated;
  const center = centerRow.migrated ? parseCenter(centerRow.data) : { ...HOTEL_DEFAULT };
  return buildAdminPeta({ migrated, rows: placeRows.migrated ? normalizePlaces(placeRows.data) : [], center });
}

/** The refusal of a point beyond the circle: 422 with the exact words, on the coordinates field. */
function assertInside(center: MapCenter, point: { lat: number; lng: number }): void {
  if (insideRadius(center, point)) return;
  const message = outsideMessage(haversineM(center, point));
  throw new ServiceError(422, message, { lat: [message] });
}

/** The centre the tables hold, or a "menunggu pembaruan sistem" 503 while they are not there. */
async function currentCenter(): Promise<{ center: MapCenter; rows: PetaPlace[] }> {
  const [placeRows, centerRow] = await Promise.all([readPlaceRows(), readCenterRow()]);
  if (!placeRows.migrated || !centerRow.migrated) throw mwWaiting(PETA_MIGRATION);
  return { center: parseCenter(centerRow.data), rows: normalizePlaces(placeRows.data) };
}

const textOrNull = (value: string | null | undefined) => (value && value.trim() ? value.trim() : null);

export async function createPlace(input: PlaceInput, actor: string): Promise<AdminPlace> {
  const { center, rows } = await currentCenter();
  if (rows.length >= MAX_PLACES) throw new ServiceError(409, `Peta sudah memuat ${MAX_PLACES} titik. Sembunyikan atau ubah yang ada.`);
  assertInside(center, input);
  const sort = Math.max(0, ...rows.filter(place => place.category === input.category).map(place => place.order)) + 1;
  const saved = await insertPlaceRow({
    id: `titik-${randomUUID().slice(0, 8)}`, category: input.category, name: input.name.trim(), address: textOrNull(input.address), lat: input.lat, lng: input.lng,
    phone: textOrNull(input.phone), hours: textOrNull(input.hours), note: textOrNull(input.note), active: true, sort,
  }, actor);
  const [place] = normalizePlaces([saved]);
  return adminPlace(place, center);
}

export async function updatePlace(id: string, input: PlaceUpdate, actor: string): Promise<AdminPlace> {
  const { center } = await currentCenter();
  if (input.lat !== undefined && input.lng !== undefined) assertInside(center, { lat: input.lat, lng: input.lng });
  const patch: PlaceWrite = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.category !== undefined) patch.category = input.category satisfies PetaCategory;
  if (input.lat !== undefined && input.lng !== undefined) { patch.lat = input.lat; patch.lng = input.lng; }
  for (const key of ["address", "phone", "hours", "note"] as const) if (input[key] !== undefined) patch[key] = textOrNull(input[key]);
  if (input.active !== undefined) patch.active = input.active;
  if (Object.keys(patch).length === 0) throw new ServiceError(422, "Tidak ada yang diubah.");
  const saved = await updatePlaceRow(id, patch, actor);
  if (!saved) throw new ServiceError(404, "Titik tidak ditemukan.");
  const [place] = normalizePlaces([saved]);
  return adminPlace(place, center);
}

/** Replace the event's centre point. Places that now fall outside the 3 km stay in the list, marked, and are no longer shown to participants. */
export async function setCenter(input: CenterInput, actor: string): Promise<MapCenter> {
  await currentCenter();
  const saved = await upsertCenterRow({ name: input.name.trim(), lat: input.lat, lng: input.lng }, actor);
  return parseCenter(saved);
}
