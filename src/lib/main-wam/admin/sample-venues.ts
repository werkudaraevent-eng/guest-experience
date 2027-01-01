import type { AdminVenue, VenueBoard } from "./tempat";

/** Invented places for the dev-preview page and the tests: the real texts and photos are data, never in the repo. */
const photo = (key: string, caption: string, from: string | null = null) => ({ key, caption, credit: null, width: 1280, height: 960, from });
const base = { address: null, aliases: [], facts: [], sections: [], published: true, hotel: false, version: "2026-12-31T09:00:00.123456+00:00" };

export const sampleVenues = (): AdminVenue[] => [
  { ...base, id: "contoh", name: "Tempat Contoh", address: "Jl. Contoh No. 1", aliases: ["Contoh"], about: "Satu atau dua kalimat tentang tempat ini.", reason: "Satu atau dua kalimat kenapa kita memilihnya.",
    facts: [{ label: "Jam buka", value: "08.00 sampai 17.00" }, { label: "Bawa", value: "Payung" }],
    photos: [photo("main-wam/tempat/satu.jpg", "Halaman depan"), { ...photo("main-wam/tempat/dua.jpg", "Pintu masuk", "2027-01-05T18:00:00+07:00"), credit: "Nama Pembuat, CC BY 4.0" }] },
  { ...base, id: "hotel-contoh", name: "Hotel Contoh", hotel: true, about: "Hotel selama acara.", reason: "Semua kegiatan ada di satu tempat.", photos: [photo("main-wam/tempat/hotel.jpg", "Lobi")],
    sections: [
      { id: "makan", title: "Tempat makan", note: "Sarapan sudah termasuk.", photos: [photo("main-wam/tempat/makan.jpg", "Meja makan")], items: [{ name: "Restoran Contoh", where: "Lantai 1", detail: "Sarapan, 06.00 sampai 10.00", cost: "gratis" }, { name: "Kafe Contoh", where: null, detail: null, cost: "berbayar" }] },
      { id: "ruangan", title: "Ruangan", note: null, photos: [], items: [{ name: "Aula Contoh dengan nama yang cukup panjang", where: "Lantai 2, dekat lift", detail: "Sampai 200 orang", cost: null }] },
    ] },
  { ...base, id: "tanpa-foto", name: "Tempat Tanpa Foto", published: false, about: "Fotonya belum ada.", reason: "Dekat dari hotel.", photos: [] },
];

export const sampleVenueBoard = (): VenueBoard => {
  const venues = sampleVenues();
  const keys = venues.flatMap(venue => [...venue.photos, ...venue.sections.flatMap(section => section.photos)].map(item => item.key));
  return { venues, migrated: true, storage: true, broken: [], links: Object.fromEntries(keys.map((key, index) => [key, `/wam/stasiun-tugu-pintu-timur.jpg?${index}`])) };
};
