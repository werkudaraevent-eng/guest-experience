import { haversineM, insideRadius, toLocal, walkMinutes, type LatLng, type LocalPoint, type MapCenter } from "./geo";
import { safeMapsUrl } from "./link";

/*
 * The places of the map (KONTRAK 47): their kinds, what a participant may read of one, and the lists the screen
 * builds from them (per category, nearest first). Pure. The data is Google Maps's, collected by hand and limited,
 * used as it is: no photo, review or rating is ever kept, and nothing here invents an hour or a phone number.
 */

export const PETA_CATEGORIES = ["makan", "belanja", "kesehatan", "atm", "ibadah", "wisata", "lainnya"] as const;
export type PetaCategory = (typeof PETA_CATEGORIES)[number];
export type PetaFilter = PetaCategory | "semua";
export const isPetaCategory = (value: unknown): value is PetaCategory => typeof value === "string" && (PETA_CATEGORIES as readonly string[]).includes(value);

/** Where a row came from: the collected data, or a point panitia added in Admin. */
export type PetaSource = "google-maps" | "panitia";

export type PetaPlace = {
  id: string;
  category: PetaCategory;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  /** As collected. Never shown for an ATM (see participantPhone). */
  phone: string | null;
  hours: string | null;
  /** The collector's or panitia's note; only a note written for participants is shown (participantNote). */
  note: string | null;
  mapsUrl: string | null;
  active: boolean;
  order: number;
  source: PetaSource;
};

/** What the browser of a participant gets of a place: only what may be read (no collector's note, no ATM phone, no row bookkeeping). */
export type ParticipantPlace = Pick<PetaPlace, "id" | "category" | "name" | "address" | "lat" | "lng" | "phone" | "hours" | "note" | "mapsUrl">;
/** A place with what the screen needs about it: its straight-line distance, walking minutes and flat position. */
export type PlacedPlace = ParticipantPlace & { meters: number; minutes: number; point: LocalPoint };

/** Collector's own words ("belum terbaca", "call center", ...) are notes for panitia, never for a participant. */
const PANITIA_NOTE = /panitia|call center|belum terbaca|belum dicek|nomor telepon/i;

/** The note a participant may read, or null. */
export function participantNote(note: string | null | undefined): string | null {
  const text = note?.trim();
  return text && !PANITIA_NOTE.test(text) ? text : null;
}

/** A note that is for panitia only (shown as a marker in Admin: "Ada catatan pengumpul data"). */
export const hasPanitiaNote = (note: string | null | undefined) => !!note && PANITIA_NOTE.test(note);

/** The phone a participant may see: an ATM's number is the bank's call center, so it is never shown; others only when there is one. */
export function participantPhone(place: Pick<PetaPlace, "category" | "phone">): string | null {
  if (place.category === "atm") return null;
  const phone = place.phone?.trim();
  return phone ? phone : null;
}

/** The number for a tel: link (digits and a leading +). */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** The opening hours as typed, or null: a row with no hours is not drawn, never "unknown". */
export const participantHours = (place: Pick<PetaPlace, "hours">): string | null => place.hours?.trim() || null;

/** A place as a participant may read it. */
export const toParticipantPlace = (place: PetaPlace): ParticipantPlace => ({
  id: place.id, category: place.category, name: place.name, address: place.address?.trim() || null, lat: place.lat, lng: place.lng,
  phone: participantPhone(place), hours: participantHours(place), note: participantNote(place.note), mapsUrl: safeMapsUrl(place.mapsUrl),
});

/** Active places inside the 3 km circle, as participants read them, with distance and position, nearest first. A place outside is never drawn, whatever its row says. */
export function participantPlaces(places: readonly PetaPlace[], center: MapCenter): PlacedPlace[] {
  return places
    .filter(place => place.active && insideRadius(center, place))
    .map(place => {
      const meters = haversineM(center, place);
      return { ...toParticipantPlace(place), meters, minutes: walkMinutes(meters), point: toLocal(center, place) };
    })
    .sort((a, b) => a.meters - b.meters || a.name.localeCompare(b.name, "id"));
}

export const filterPlaces = <T extends Pick<PetaPlace, "category">>(places: readonly T[], filter: PetaFilter): T[] => (filter === "semua" ? [...places] : places.filter(place => place.category === filter));

/** How many places each chip shows: "semua" and one per category (a category with none is 0). */
export function categoryCounts(places: readonly Pick<PetaPlace, "category">[]): Record<PetaFilter, number> {
  const counts = Object.fromEntries([["semua", places.length], ...PETA_CATEGORIES.map(key => [key, 0])]) as Record<PetaFilter, number>;
  for (const place of places) counts[place.category] += 1;
  return counts;
}

/**
 * Where "Di luar peta" lists stations outside the 3 km circle (coordinates verified from OpenStreetMap/Google Maps).
 * Each row opens Google Maps Directions directly to the exact station pin, by car.
 */
export const OUTSIDE_PLACES = [
  { id: "stasiun-malang", name: "Stasiun Malang Kota Baru", address: "Jl. Trunojoyo No.79, Klojen, Kota Malang", lat: -7.97778, lng: 112.6374, distance: "19 sampai 21", photo: null as string | null },
  { id: "stasiun-tugu", name: "Stasiun Tugu Yogyakarta · Pintu Timur", address: "Jl. P. Mangkubumi, Sosromenduran, Gedong Tengen, Kota Yogyakarta", lat: -7.7891618, lng: 110.3646626, distance: "320", photo: "/wam/stasiun-tugu-pintu-timur.jpg" as string | null },
] as const;
export type OutsidePlace = (typeof OUTSIDE_PLACES)[number];

/** Rows from the database or the seed in their stored shape → places; anything unusable is dropped (never a half place). */
export function normalizePlaces(rows: readonly unknown[]): PetaPlace[] {
  const places: PetaPlace[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const raw = row as Record<string, unknown>;
    const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
    const id = text(raw.id), name = text(raw.name), category = raw.category;
    const point: LatLng = { lat: Number(raw.lat), lng: Number(raw.lng) };
    if (!id || !name || !isPetaCategory(category) || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) continue;
    places.push({
      id, category, name, address: text(raw.address), lat: point.lat, lng: point.lng, phone: text(raw.phone), hours: text(raw.hours), note: text(raw.note),
      mapsUrl: text(raw.mapsUrl ?? raw.maps_url), active: raw.active !== false, order: Number.isFinite(Number(raw.order ?? raw.sort)) ? Number(raw.order ?? raw.sort) : 0,
      source: raw.source === "panitia" ? "panitia" : "google-maps",
    });
  }
  return places;
}
