import { z } from "zod";
import { placeName, venuePhotoSchema, type VenueRow } from "../tempat";

/*
 * Admin WAM 2026 → Tempat dan hotel (owner, 31 Dec 2026: "dimana aku bisa ganti detailnya atau deskripsi tempat"): the
 * venues' texts, photos and whether they show, changed without SQL or a release. The saved row must stay readable for the
 * participants' screens (venueRowSchema in ../tempat), so the limits here are the same ones, with words an admin reads.
 * Pure: shared by the page and the server.
 */

export const VENUE_LIMITS = {
  name: 80, address: 200, about: 500, reason: 400, facts: 8, factLabel: 40, factValue: 240, photos: 8, caption: 160, credit: 160,
  sections: 10, sectionTitle: 60, sectionNote: 300, sectionPhotos: 6, items: 40, itemName: 80, itemWhere: 80, itemDetail: 300, aliases: 20,
} as const;
const L = VENUE_LIMITS;

const words = (max: number, empty: string) => z.string().trim().min(1, empty).max(max, `Paling panjang ${max} karakter.`);
const maybe = (max: number) => z.string().trim().max(max, `Paling panjang ${max} karakter.`).nullable().transform(value => value || null);

const photo = venuePhotoSchema.extend({ caption: words(L.caption, "Tulis keterangan fotonya."), credit: maybe(L.credit), from: z.iso.datetime({ offset: true, message: "Waktu tampilnya tidak terbaca." }).nullable() });
const section = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,40}$/, "Bagian tidak dikenali. Muat ulang halaman."),
  title: words(L.sectionTitle, "Tulis judul bagiannya."),
  note: maybe(L.sectionNote),
  items: z.array(z.object({
    name: words(L.itemName, "Tulis namanya."),
    where: maybe(L.itemWhere),
    detail: maybe(L.itemDetail),
    cost: z.enum(["gratis", "berbayar"]).nullable(),
  })).max(L.items, `Paling banyak ${L.items} baris per bagian.`),
  photos: z.array(photo).max(L.sectionPhotos, `Paling banyak ${L.sectionPhotos} foto per bagian.`),
}).refine(value => value.items.length + value.photos.length > 0, { message: "Isi minimal satu baris atau satu foto, atau hapus bagian ini.", path: ["items"] });

/** What the editor changes. The id, the pin on the map and the order among the venues are not changed here. */
export const venueContentSchema = z.object({
  published: z.boolean(),
  name: words(L.name, "Tulis nama tempatnya."),
  address: maybe(L.address),
  /** Other names the Agenda uses for this place. */
  aliases: z.array(words(L.name, "Tulis namanya.")).max(L.aliases, `Paling banyak ${L.aliases} nama.`),
  about: words(L.about, "Tulis deskripsinya."),
  reason: words(L.reason, "Tulis alasannya."),
  facts: z.array(z.object({ label: words(L.factLabel, "Tulis judulnya."), value: words(L.factValue, "Tulis isinya.") })).max(L.facts, `Paling banyak ${L.facts} info.`),
  photos: z.array(photo).max(L.photos, `Paling banyak ${L.photos} foto.`),
  sections: z.array(section).max(L.sections, `Paling banyak ${L.sections} bagian.`),
}).refine(value => new Set(value.sections.map(item => item.id)).size === value.sections.length, { message: "Ada dua bagian yang sama. Muat ulang halaman.", path: ["sections"] });
export type VenueContent = z.infer<typeof venueContentSchema>;

/** `version`: the row as this admin opened it (its updated_at); somebody else's later change is then never overwritten. */
export const venueInputSchema = z.object({ version: z.string().min(1).max(64), venue: venueContentSchema });
export type VenueInput = z.infer<typeof venueInputSchema>;

/** A new venue: hidden until the admin turns it on, without the hotel's sections. */
export const newVenueSchema = z.object({ venue: venueContentSchema });
export const emptyVenue: VenueContent = { published: false, name: "", address: null, aliases: [], about: "", reason: "", facts: [], photos: [], sections: [] };

export type AdminVenue = VenueContent & { id: string; version: string; /** The hotel: the only one with a page of its own (Info hotel) and so with sections. */ hotel: boolean };
export type VenueBoard = {
  venues: AdminVenue[]; migrated: boolean; /** Photos can be uploaded. */ storage: boolean;
  /** Where each photo opens, by its key. */
  links: Record<string, string>;
  /** Venues whose row cannot be read, by id. */
  broken: string[];
};

export const venueContent = (row: VenueRow, published: boolean): VenueContent => ({
  published, name: row.name, address: row.address, aliases: row.aliases, about: row.about, reason: row.reason, facts: row.facts, photos: row.photos, sections: row.sections,
});

/** Every photo of a venue, its sections' too. */
export const venuePhotos = (venue: Pick<VenueContent, "photos" | "sections">) => [...venue.photos, ...venue.sections.flatMap(item => item.photos)];

/** Held back until a moment that has not come: participants do not get it yet. */
export const isHeld = (item: { from: string | null }, now: number) => !!item.from && Date.parse(item.from) > now;

export const VENUE_PHOTO_BYTES = 4 * 1024 * 1024;
/** A photo Admin uploaded. Only these, and the ones a venue already has, may be saved: a row never points at another private file. */
export const venuePhotoKey = (id: string) => `main-wam/tempat/${id}.jpg`;
export const isUploadedVenuePhoto = (key: string) => /^main-wam\/tempat\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$/.test(key);

/** Rows added and left empty are not a mistake: they are dropped before the check. */
export const tidyVenue = (venue: VenueContent): VenueContent => ({
  ...venue,
  aliases: venue.aliases.filter(value => value.trim()),
  facts: venue.facts.filter(fact => fact.label.trim() || fact.value.trim()),
  sections: venue.sections.map(item => ({ ...item, items: item.items.filter(row => row.name.trim() || row.where?.trim() || row.detail?.trim()) })),
});

/** The id of a new venue: its name in small letters, with a number when that is taken. "foto" is the address photos are uploaded to. */
export function newVenueId(name: string, taken: readonly string[]): string {
  const base = placeName(name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")).replace(/ /g, "-").slice(0, 50).replace(/-$/, "");
  const start = base.length >= 2 ? base : "tempat";
  for (let number = 1; ; number += 1) {
    const id = number === 1 ? start : `${start}-${number}`;
    if (id !== "foto" && !taken.includes(id)) return id;
  }
}

/** The venue that already answers to one of these names: a session's place can only be one of them. */
export const venueWithName = <T extends { name: string; aliases: readonly string[] }>(names: readonly string[], venues: readonly T[]): T | undefined =>
  venues.find(venue => [venue.name, ...venue.aliases].some(name => names.some(other => placeName(other) === placeName(name))));

/** The names after a save: a venue that is renamed keeps its old name as an alias, so the sessions that name it still find it. */
export function aliasesAfter(before: { name: string; aliases: readonly string[] }, after: { name: string; aliases: readonly string[] }): string[] {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const names = same(before.name, after.name) ? after.aliases : [...after.aliases, before.name];
  return names.filter((name, index) => !same(name, after.name) && names.findIndex(other => same(other, name)) === index).slice(-L.aliases);
}
