import { directionsUrl } from "./link";
import type { PetaPlace } from "./places";

/*
 * Detail sesi's place row and the map (KONTRAK 47): from the text of a session's place, a link to the map, a link
 * to Google Maps, or nothing. Pure. Panitia type the place as free text, so this only claims what it can tell:
 *  - a train, a route (A → B), a home, a phone or a room is nowhere on this map: no link;
 *  - a station is outside the circle (19 to 21 km): "Buka di Maps", by name, by car;
 *  - the hotel's own rooms and grounds (Aula, Lobby, Ballroom, Resto, Taman, Lawn, ...): the Hotel pin;
 *  - a place that is one of the map's places by name (Pasar Among Tani): that place;
 *  - anything else (Coban Rondo is far away): no link, never a guess.
 */

export type SessionMapLink =
  | { kind: "peta"; placeId: string }
  | { kind: "maps"; url: string };

/** The id the Hotel pin has in the screen's `tempat` address. */
export const HOTEL_ID = "hotel";

/** A route ("Hotel → St. Malang") is not a place. */
const ROUTE = /→|->/;
const NOT_ON_MAP = /\b(gerbong|kereta|di rumah|rumah|di hp|via hp|kamarmu|kamar)\b|^\s*(off|-|n\/a)\s*$/i;
const STATION = /\bstasiun\b/i;
const HOTEL_GROUNDS = /\b(hotel|aula|lobby|lobi|ballroom|resto|restoran|taman|lawn|kolam|lantai|ruang|meeting room|rooftop|lapangan|halaman|pendopo|gazebo)\b/i;

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/** The part before " · " or "(": "Stasiun Tugu · pintu selatan" → "Stasiun Tugu". */
const headOf = (text: string) => text.split(/\s[·|]\s|\(/)[0].trim();

/** Verified coordinates for event venues and railway stations. */
const STASIUN_TUGU = { lat: -7.7891618, lng: 110.3646626 };
const STASIUN_MALANG = { lat: -7.97778, lng: 112.6374 };
const BNS = { lat: -7.8965741, lng: 112.5345361 };

export function sessionMapLink(placeText: string | null | undefined, places: readonly Pick<PetaPlace, "id" | "name" | "active">[] = []): SessionMapLink | null {
  const text = placeText?.trim();
  if (!text || ROUTE.test(text)) return null;
  if (NOT_ON_MAP.test(text) && !STATION.test(text)) return null;
  const head = headOf(text);
  const lower = head.toLowerCase();
  if (/\bstasiun\s+(tugu|yogyakarta)\b/.test(lower) || (lower.includes("pintu timur") && /\b(stasiun|tugu|yogyakarta)\b/.test(text.toLowerCase()))) return { kind: "maps", url: directionsUrl(STASIUN_TUGU, "driving") };
  if (/\bstasiun\s+malang\b/.test(lower)) return { kind: "maps", url: directionsUrl(STASIUN_MALANG, "driving") };
  if (STATION.test(text)) return { kind: "maps", url: directionsUrl({ name: head }, "driving") };
  if (lower.includes("batu night spectacular") || /\bbns\b/.test(lower)) {
    const bns = places.find(place => place.active && place.id === "batu-night-spectacular");
    return bns ? { kind: "peta", placeId: bns.id } : { kind: "maps", url: directionsUrl(BNS, "driving") };
  }
  // One of the map's own places by name, when the whole text is its name (or its name starts the text).
  const wanted = normalize(head);
  const named = wanted.length >= 4
    ? places.find(place => place.active && (normalize(place.name) === wanted || normalize(place.name).startsWith(`${wanted} `) || wanted.startsWith(`${normalize(place.name)} `)))
    : undefined;
  if (named) return { kind: "peta", placeId: named.id };
  if (HOTEL_GROUNDS.test(text)) return { kind: "peta", placeId: HOTEL_ID };
  return null;
}
