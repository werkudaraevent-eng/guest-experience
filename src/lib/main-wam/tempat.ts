import { z } from "zod";

/*
 * Cerita tempat (owner, 31 Dec 2026): every venue of the agenda with photos to enlarge, a short description, the facts a
 * guest needs there and why it was chosen. The texts and photos are data (mw_venues), never in the code: they are
 * changed in Admin WAM 2026 → Tempat dan hotel, and a venue shows only once `published` is true. Pure: shapes and which venue a session is at.
 *
 * A venue with `sections` also has a page of its own: the hotel's (owner, 31 Dec 2026), with every room, place to eat,
 * facility and ride, where each one is and whether it is free.
 */

export const TEMPAT_MIGRATION = "202612310010_main_wam_tempat.sql";

const text = (max: number) => z.string().trim().min(1).max(max);

export const venuePhotoSchema = z.object({
  /** The object's key in R2, or a path under /public. */
  key: text(300),
  /** What the photo shows: under it, and as its alternative text. */
  caption: text(160),
  /** The maker and licence, when the licence asks for it. */
  credit: text(160).nullish().transform(value => value ?? null),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** Not shown before this moment: a photo that would give away a question of Guess the Spot. */
  from: z.iso.datetime({ offset: true }).nullish().transform(value => value ?? null),
});

/** One group of a venue's page ("Tempat makan"): its rows, each with where it is (the floor), what to know and its price, only as free or paid. */
export const venueSectionSchema = z.object({
  /** The section's place on the page (#makan). */
  id: z.string().regex(/^[a-z0-9-]{2,40}$/),
  title: text(60),
  note: text(300).nullish().transform(value => value ?? null),
  items: z.array(z.object({
    name: text(80),
    /** "Lantai 2", "Di theme park". Left out until somebody has checked it on the spot. */
    where: text(80).nullish().transform(value => value ?? null),
    detail: text(300).nullish().transform(value => value ?? null),
    cost: z.enum(["gratis", "berbayar"]).nullish().transform(value => value ?? null),
  })).max(40),
  photos: z.array(venuePhotoSchema).max(6).default([]),
});

export const venueRowSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,60}$/),
  name: text(80),
  address: text(200).nullish().transform(value => value ?? null),
  /** The pin of Sekitar hotel (mw_map_places id, "hotel", or a place outside the map). */
  map_place_id: text(80).nullish().transform(value => value ?? null),
  /** The names panitia type as a session's place. */
  aliases: z.array(text(80)).max(20),
  about: text(500),
  reason: text(400),
  facts: z.array(z.object({ label: text(40), value: text(240) })).max(8),
  photos: z.array(venuePhotoSchema).max(8),
  sections: z.array(venueSectionSchema).max(10).default([]),
});
export type VenueRow = z.infer<typeof venueRowSchema>;

export type VenuePhoto = { src: string; caption: string; credit: string | null; width: number; height: number };
/** A venue as the phone gets it. */
export type Venue = {
  id: string; name: string; address: string | null; mapPlaceId: string | null; aliases: string[];
  about: string; reason: string; facts: { label: string; value: string }[]; photos: VenuePhoto[];
  /** It has a page of its own, with its sections. */
  guide: boolean;
};
export type VenueSection = Omit<z.infer<typeof venueSectionSchema>, "photos"> & { photos: VenuePhoto[] };
/** A venue with everything its own page shows. */
export type VenueGuide = Venue & { sections: VenueSection[] };

/** A place's name as it is compared: capitals, dashes and double spaces do not matter. */
export const placeName = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * The venues a session's place names, in the order they are written. Panitia type it freely, so only a whole name counts:
 * "Sego Tempong Cak Uut dan Kayutangan" is two venues and "Klub Bunga Hotel · Ballroom" is the hotel, but a route
 * ("Klub Bunga Hotel ke Kota Malang") and "Dekat Alun-Alun Kota Batu (TBC)" are none.
 */
export function venuesOfPlace<T extends Pick<Venue, "id" | "name" | "aliases">>(place: string | null | undefined, venues: readonly T[]): T[] {
  if (!place?.trim()) return [];
  const found: T[] = [];
  for (const part of place.split(/\s+dan\s+|\s*[,&]\s*/i)) {
    const name = placeName(part.split(/\s[·|]\s|\(/)[0]);
    const venue = name && venues.find(item => [item.name, ...item.aliases].some(alias => placeName(alias) === name));
    if (venue && !found.includes(venue)) found.push(venue);
  }
  return found;
}

/** The venue behind a pin of Sekitar hotel. */
export const venueOfPin = <T extends Pick<Venue, "mapPlaceId">>(pin: string | null | undefined, venues: readonly T[]): T | null =>
  (pin && venues.find(item => item.mapPlaceId === pin)) || null;
