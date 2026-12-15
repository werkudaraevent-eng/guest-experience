import { validCoordinate, type LatLng } from "./geo";

/*
 * Google Maps links, in both directions (KONTRAK 47). Pure.
 *  - parseMapsLink: what panitia pastes in Admin WAM. ONLY the coordinates are read from it; the name, category, note
 *    and opening hours are typed by panitia. A short link (maps.app.goo.gl) cannot be read without opening it.
 *  - directionsUrl: the button "Arah": Google's official keyless link. A place opens by its coordinates only;
 *    a place with no coordinates here (the station, outside the map) opens by its name, by car.
 */

export type MapsLinkResult =
  | { status: "kosong" }
  | { status: "pendek" }
  | { status: "tidak" }
  | { status: "ok"; lat: number; lng: number };

const SHORT = /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)/i;
const NUMBER = "-?\\d{1,3}(?:\\.\\d+)?";
/** The place's own coordinates: Google writes them as `!3d<lat>!4d<lng>` inside the data of a place link. */
const PLACE_DATA = new RegExp(`!3d(${NUMBER})!4d(${NUMBER})`);
/** The map's centre, `@lat,lng,zoom`: where the map was looking, usually the place. */
const AT = new RegExp(`@(${NUMBER}),(${NUMBER})`);
/** `?q=lat,lng`, `ll=`, `query=`, `destination=`, `center=` (a comma may be written %2C). */
const PARAM = new RegExp(`[?&](?:q|ll|query|destination|center)=(${NUMBER})(?:,|%2C)(${NUMBER})`, "i");
/** Just two numbers, "-7.8857, 112.5213". */
const PLAIN = new RegExp(`^\\s*(${NUMBER})\\s*[,;]\\s*(${NUMBER})\\s*$`);

export function parseMapsLink(text: string): MapsLinkResult {
  const value = text.trim();
  if (!value) return { status: "kosong" };
  if (SHORT.test(value)) return { status: "pendek" };
  const match = PLACE_DATA.exec(value) ?? AT.exec(value) ?? PARAM.exec(value) ?? PLAIN.exec(value);
  if (!match) return { status: "tidak" };
  const point: LatLng = { lat: Number(match[1]), lng: Number(match[2]) };
  return validCoordinate(point) ? { status: "ok", lat: point.lat, lng: point.lng } : { status: "tidak" };
}

/** The words Admin WAM shows under the field for each answer (Indonesian: panitia screens stay Indonesian). */
export const linkWords = {
  kosong: "Tempel tautan tempat dari Google Maps. Koordinatnya dibaca otomatis.",
  pendek: "Tautan pendek belum bisa dibaca. Buka tautannya di browser, lalu salin tautan panjang dari bilah alamat.",
  tidak: "Koordinat tidak ditemukan di tautan ini. Pakai tautan tempat atau titik dari Google Maps.",
} as const;

export type DirectionsMode = "walking" | "driving";

/** Where "Arah" goes: coordinates (a point on the map) or a name (a place outside the map). */
export type DirectionsTarget = LatLng | { name: string };

/** Coordinates win when a target has both (a centre carries its name too). */
const hasCoordinates = (target: DirectionsTarget): target is LatLng => "lat" in target && "lng" in target;

/** https://www.google.com/maps/dir/?api=1&destination=<lat,lng>&travelmode=walking: official, no API key. */
export function directionsUrl(target: DirectionsTarget, mode: DirectionsMode = "walking"): string {
  const destination = hasCoordinates(target) ? `${target.lat},${target.lng}` : encodeURIComponent(target.name);
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=${mode}`;
}

/** A place's own Google Maps page is shown only when it is a plain https link to Google. */
export function safeMapsUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && /(^|\.)google\.com$/i.test(parsed.hostname) && parsed.pathname.startsWith("/maps") ? parsed.toString() : null;
  } catch { return null; }
}
