import { z } from "zod";
import { PETA_CATEGORIES } from "./places";

/*
 * What Admin WAM sends for the map (KONTRAK 47). The coordinates arrive already read from the pasted Google Maps link
 * (parseMapsLink, in the browser and again here when needed); the name, category, note and opening hours are typed by
 * panitia. The server repeats the radius check against the event's centre (a point more than 3 km out is refused).
 */

const optionalText = (max: number) => z.string().trim().max(max, `Maksimal ${max} huruf.`).nullable().optional();
const latitude = z.number("Koordinat tidak terbaca.").min(-90).max(90);
const longitude = z.number("Koordinat tidak terbaca.").min(-180).max(180);

const placeFields = {
  name: z.string("Isi nama tempat.").trim().min(1, "Isi nama tempat.").max(120, "Maksimal 120 huruf."),
  category: z.enum(PETA_CATEGORIES, "Pilih kategori."),
  lat: latitude,
  lng: longitude,
  address: optionalText(300),
  phone: optionalText(40),
  hours: optionalText(160),
  note: optionalText(300),
};

/** A new place. */
export const placeInputSchema = z.object(placeFields);
export type PlaceInput = z.infer<typeof placeInputSchema>;

/** A change to a place: any field, and the switch (shown to participants or hidden). The coordinates come together. */
export const placeUpdateSchema = placeInputSchema.partial().extend({ active: z.boolean().optional() })
  .refine(value => (value.lat === undefined) === (value.lng === undefined), { message: "Koordinat harus lengkap.", path: ["lat"] });
export type PlaceUpdate = z.infer<typeof placeUpdateSchema>;

/** The event's centre (the hotel): its coordinates read from a pasted link, and its name. */
export const centerInputSchema = z.object({
  name: z.string("Isi nama tempat.").trim().min(1, "Isi nama tempat.").max(120, "Maksimal 120 huruf."),
  lat: latitude,
  lng: longitude,
});
export type CenterInput = z.infer<typeof centerInputSchema>;

/** Most places the map holds (the participant's list and the admin's stay light). */
export const MAX_PLACES = 300;
