import { readFileSync } from "node:fs";
import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../peserta/Frame";
import { previewLog, previewSessions, previewTime } from "../peserta/sample";
import { SessionSheet } from "@/components/main-wam/peserta/agenda/SessionSheet";
import { PetaScreen } from "@/components/main-wam/peta/PetaScreen";
import { HotelScreen } from "@/components/main-wam/tempat/HotelScreen";
import { HOTEL_DEFAULT } from "@/lib/main-wam/peta/geo";
import { participantPlaces } from "@/lib/main-wam/peta/places";
import { seedPlaces } from "@/lib/main-wam/peta/resolve";
import { sessionView } from "@/lib/main-wam/peserta/session";
import { sampleSessionIds } from "@/lib/main-wam/sample";
import { venuesOfPlace, type Venue, type VenueGuide } from "@/lib/main-wam/tempat";
import { mainWamPath } from "@/lib/routes";

export const dynamic = "force-dynamic";

/** The real texts and photos are data (mw_venues), so this is one made-up place with the one photo the repo has. */
const photo = { src: "/wam/stasiun-tugu-pintu-timur.jpg", caption: "Halaman stasiun di sisi pintu timur", credit: null, width: 1280, height: 960 };
const samples: Venue[] = [
  { id: "contoh", name: "Tempat Contoh", address: "Jl. Contoh No. 1", mapPlaceId: "stasiun-tugu", aliases: ["Contoh"], about: "Satu atau dua kalimat tentang tempat ini.", reason: "Satu atau dua kalimat kenapa kita memilihnya.",
    facts: [{ label: "Jam buka", value: "08.00 sampai 17.00" }, { label: "Bawa", value: "Payung" }], photos: [photo, { ...photo, src: `${photo.src}?2`, caption: "Foto kedua", credit: "Nama Pembuat, CC BY 4.0" }], guide: false },
  { id: "hotel", name: "Hotel Contoh", address: null, mapPlaceId: "hotel", aliases: [], about: "Hotel selama acara.", reason: "Semua kegiatan ada di satu tempat.", facts: [], photos: [photo], guide: true },
  { id: "tanpa-foto", name: "Tempat Tanpa Foto", address: null, mapPlaceId: null, aliases: [], about: "Fotonya belum ada.", reason: "Dekat dari hotel.", facts: [], photos: [], guide: false },
];

/** The hotel's own page. `HOTEL_PREVIEW` names a JSON file outside the repo with the real texts (they are data), to look at them before they are published. */
const sampleHotel: VenueGuide = { ...samples[1], address: "Jl. Contoh No. 2", photos: samples[0].photos, sections: [
  { id: "makan", title: "Tempat makan", note: "Sarapan sudah termasuk.", photos: [photo], items: [{ name: "Restoran Contoh", where: "Lantai 1", detail: "Sarapan, 06.00 sampai 10.00", cost: "gratis" }, { name: "Kafe Contoh", where: null, detail: null, cost: "berbayar" }] },
  { id: "ruangan", title: "Ruangan", note: null, photos: [], items: [{ name: "Aula Contoh dengan nama yang cukup panjang", where: "Lantai 2, dekat lift", detail: "Sampai 200 orang", cost: null }] },
] };
const previewHotel = (): VenueGuide => process.env.HOTEL_PREVIEW ? JSON.parse(readFileSync(process.env.HOTEL_PREVIEW, "utf8")) as VenueGuide : sampleHotel;

/** Cerita tempat (dev-preview, 404 in production): Detail sesi at ?tempat=<name>, ?layar=peta with ?pin=, or ?layar=hotel. */
export default async function PreviewTempat({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const now = previewTime({ waktu: "pemaparan" }), lang = previewLang(params);
  if (params.layar === "peta") return <Frame path={mainWamPath.map()} now={now} lang={lang}>
    <PetaScreen center={HOTEL_DEFAULT} places={participantPlaces(seedPlaces(), HOTEL_DEFAULT)} venues={samples} initialPlace={params.pin ?? null} force={params.pin ? {} : { view: "daftar" }} />
  </Frame>;
  if (params.layar === "hotel") return <Frame path={mainWamPath.hotel} now={now} lang={lang}><HotelScreen hotel={previewHotel()} /></Frame>;
  const place = params.tempat ?? samples.map(venue => venue.name).join(" dan ");
  const session = previewSessions(now).find(item => item.id === sampleSessionIds.pemaparan)!;
  const view = { ...sessionView(session, now, previewLog(now), false, lang), place };
  return <Frame path={mainWamPath.session(session.id)} now={now} lang={lang}>
    <SessionSheet view={view} contact={null} denahHref={null} venues={venuesOfPlace(place, samples)} closeHref={mainWamPath.agenda()} slots={{}} />
  </Frame>;
}
