/*
 * The place name a Momen photo shows (owner's decision, 23 Dec 2026): never the person's exact position, only the name
 * of a known point of the event that the photo was taken near. Order: the session's own place (the agenda), else the
 * nearest known point (the hotel, the map's places) within NEAR_METRES, else nothing. Pure; shared by the server and tests.
 */

/** How close a photo must be to a known point to carry its name. */
export const NEAR_METRES = 300;

export type KnownPoint = { name: string; lat: number; lng: number };

/** Great-circle distance in metres (haversine). */
export function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The nearest known point's name within `near` metres of the position, or null. */
export function nearestPlace(position: { lat: number; lng: number } | null, points: readonly KnownPoint[], near = NEAR_METRES): string | null {
  if (!position) return null;
  let best: { name: string; d: number } | null = null;
  for (const point of points) {
    const name = point.name.trim();
    if (!name) continue;
    const d = metresBetween(position, point);
    if (d <= near && (!best || d < best.d)) best = { name, d };
  }
  return best?.name ?? null;
}

/** The place a photo shows: its session's place first, then the nearest known point, else null. */
export function photoPlace(sessionPlace: string | null | undefined, position: { lat: number; lng: number } | null, points: readonly KnownPoint[]): string | null {
  const own = sessionPlace?.trim();
  if (own) return own;
  return nearestPlace(position, points);
}
