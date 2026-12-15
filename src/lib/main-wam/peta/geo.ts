import type { Lang } from "@/lib/main-wam/i18n/types";

/*
 * Peta sekitar hotel (KONTRAK 47): the plain geometry of the map. Pure, no server and no browser.
 * Distances are straight lines (haversine); the walking time is an estimate from them (80 m a minute),
 * never a route. The map is flat around the event's centre: x is metres east, y metres south
 * (screen direction), so a place at the centre is (0, 0).
 */

/** The map is locked to this radius around the centre (KONTRAK 47); nothing in the app changes it. */
export const RADIUS_M = 3000;
/** Walking pace of the estimate. */
export const WALK_M_PER_MIN = 80;

export type LatLng = { lat: number; lng: number };
export type MapCenter = LatLng & { name: string };
export type LocalPoint = { x: number; y: number };

/** The hotel of the deck (Klub Bunga Theme Park Hotel). Panitia can replace it (Admin WAM → Peta sekitar hotel): the hotel is not final. */
export const HOTEL_DEFAULT: MapCenter = { name: "Klub Bunga Theme Park Hotel", lat: -7.885671, lng: 112.5213524 };

const EARTH_RADIUS_M = 6_371_008.8;
const toRad = (degrees: number) => (degrees * Math.PI) / 180;

/** Straight-line distance in metres between two coordinates. */
export function haversineM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Metres east (x) and south (y) of the centre: a flat plane that is exact enough inside 3 km. */
export function toLocal(center: LatLng, point: LatLng): LocalPoint {
  const kx = 111_320 * Math.cos(toRad(center.lat)), ky = 110_574;
  return { x: (point.lng - center.lng) * kx, y: -(point.lat - center.lat) * ky };
}

/** The other way: a local point back to a coordinate (used to place the base map when the centre moved). */
export function fromLocal(center: LatLng, point: LocalPoint): LatLng {
  const kx = 111_320 * Math.cos(toRad(center.lat)), ky = 110_574;
  return { lat: center.lat - point.y / ky, lng: center.lng + point.x / kx };
}

export const distanceFrom = (center: LatLng, point: LatLng) => haversineM(center, point);
export const insideRadius = (center: LatLng, point: LatLng) => haversineM(center, point) <= RADIUS_M;

/** Whole minutes of walking, at least 1. */
export const walkMinutes = (meters: number) => Math.max(1, Math.round(meters / WALK_M_PER_MIN));

/** "350 m" under a kilometre (nearest 10 m, at least 10), else "1,9 km" ("1.9 km" in English). */
export function formatDistance(lang: Lang, meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  const km = (Math.round(meters / 100) / 10).toFixed(1);
  return `${lang === "en" ? km : km.replace(".", ",")} km`;
}

/**
 * The kilometres of the refusal "Titik ini {x} km dari hotel, di luar batas peta": one decimal, and never 3,0
 * (a point just past the edge reads 3,1, so the message never says it is inside).
 */
export function outsideKm(meters: number): string {
  const km = Math.max(RADIUS_M / 1000 + 0.1, Math.round(meters / 100) / 10);
  return km.toFixed(1).replace(".", ",");
}

/** The exact words of the refusal of a point outside the map (Admin WAM; Indonesian only). */
export const outsideMessage = (meters: number) => `Titik ini ${outsideKm(meters)} km dari hotel, di luar batas peta`;

/** Coordinates that exist on Earth. */
export const validCoordinate = (point: LatLng) => Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
