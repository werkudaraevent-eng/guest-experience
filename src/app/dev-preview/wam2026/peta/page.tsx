import { notFound } from "next/navigation";
import Link from "next/link";
import { ConsoleShell } from "@/components/console";
import { PetaAdmin } from "@/components/admin/wam-acara/peta/PetaAdmin";
import { previewLang } from "@/components/main-wam/dev/lang";
import { PetaCard } from "@/components/main-wam/peta/PetaCard";
import { PetaScreen, type PetaForce } from "@/components/main-wam/peta/PetaScreen";
import { SessionSheet } from "@/components/main-wam/peserta/agenda/SessionSheet";
import { BerandaScreen } from "@/components/main-wam/peserta/beranda/BerandaScreen";
import { SayaScreen } from "@/components/main-wam/peserta/saya/SayaScreen";
import { buildAdminPeta } from "@/lib/main-wam/peta/admin-board";
import { fromLocal, HOTEL_DEFAULT, toLocal } from "@/lib/main-wam/peta/geo";
import { participantPlaces, type PetaFilter } from "@/lib/main-wam/peta/places";
import { seedPlaces } from "@/lib/main-wam/peta/resolve";
import { contactLinks } from "@/lib/main-wam/peserta/contact";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { profileLine, roomRow } from "@/lib/main-wam/peserta/saya";
import { sessionView } from "@/lib/main-wam/peserta/session";
import { samplePeople, sampleSessionIds } from "@/lib/main-wam/sample";
import { sessionMapLink } from "@/lib/main-wam/peta/session-place";
import { mainWamPath } from "@/lib/routes";
import { Frame } from "../peserta/Frame";
import { previewHome, previewLog, previewSessions, previewTime, previewViewer } from "../peserta/sample";
import admin from "@/components/admin/admin.module.css";
import jump from "./jump.module.css";

export const dynamic = "force-dynamic";

/*
 * Sekitar hotel (KONTRAK 47) with sample data, no sign-in: every state of the feature, one at a time.
 * ?layar=<state> (the list below, also in the box "Keadaan" at the bottom left) and ?lang=en. The places are the bundled ones (the map's own fallback),
 * the base map is the real file. "Lokasiku" states are forced (no permission is asked here), the buttons work as in the app.
 * Beranda, Saya and Detail sesi are drawn here with the real components and the same sample data as their own previews, so the card, the row and the link show.
 * Hidden on the real production site; shown on a Vercel preview deployment and locally.
 */

const GROUPS: { label: string; states: { key: string; label: string }[] }[] = [
  { label: "Peta", states: [
    { key: "peta", label: "Peta" }, { key: "filter", label: "Filter Makan" }, { key: "daftar", label: "Daftar" }, { key: "luar", label: "Di luar peta" },
    { key: "kosong", label: "Kategori kosong" },
  ] },
  { label: "Tempat", states: [{ key: "sheet", label: "Sheet tempat" }, { key: "sheetjam", label: "Sheet tanpa jam" }, { key: "sheetatm", label: "Sheet ATM" }] },
  { label: "Lokasiku", states: [
    { key: "lokizin", label: "Izin" }, { key: "loktolak", label: "Ditolak" }, { key: "lokluar", label: "Di luar 3 km" }, { key: "lokaktif", label: "Aktif" },
  ] },
  { label: "Keadaan", states: [{ key: "memuat", label: "Memuat" }, { key: "gagal", label: "Gagal dimuat" }, { key: "offline", label: "Offline" }] },
  { label: "Titik masuk", states: [
    { key: "beranda", label: "Beranda" }, { key: "saya", label: "Saya" }, { key: "detail", label: "Detail sesi" }, { key: "detailluar", label: "Detail sesi, stasiun" }, { key: "detailtanpa", label: "Detail sesi, tanpa tautan" },
  ] },
  { label: "Panitia", states: [
    { key: "panitia", label: "Titik di peta" }, { key: "tambah", label: "Tambah titik" }, { key: "luar3", label: "Titik di luar 3 km" }, { key: "pusat", label: "Titik pusat" }, { key: "menunggu", label: "Menunggu pembaruan" },
  ] },
];
const STATES = new Set(GROUPS.flatMap(group => group.states.map(state => state.key)));

/** Hidden only on the real production site; a Vercel preview deployment and local development show it. */
const hiddenHere = () => (process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.NODE_ENV === "production");

const SAMPLE_LINK_INSIDE = "https://www.google.com/maps/place/Contoh+tempat/@-7.8832,112.5249,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d-7.8832!4d112.5249";
const SAMPLE_LINK_FAR = "https://www.google.com/maps/place/Contoh+jauh/@-7.9777,112.6370,17z";

export default async function PreviewPeta({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (hiddenHere()) notFound();
  const params = await searchParams;
  const lang = previewLang(params);
  const state = params.layar && STATES.has(params.layar) ? params.layar : "peta";
  const query = lang === "en" ? "lang=en" : "";
  const to = (path: string, extra = "") => `${path}${[extra, query].filter(Boolean).length ? `?${[extra, query].filter(Boolean).join("&")}` : ""}`;

  const switcher = (current: string) => <details className={jump.box}>
    <summary>Keadaan</summary>
    <div className={jump.panel}>
      {GROUPS.map(group => <div key={group.label}>
        <p className={jump.group}>{group.label}</p>
        <ul className={jump.list}>{group.states.map(item => <li key={item.key}>
          <Link href={to("/dev-preview/wam2026/peta", `layar=${item.key}`)} aria-current={item.key === current ? "page" : undefined}>{item.label}</Link>
        </li>)}</ul>
      </div>)}
    </div>
  </details>;


  const center = HOTEL_DEFAULT;
  const all = participantPlaces(seedPlaces(), center);
  const find = (match: (place: (typeof all)[number]) => boolean) => all.find(match)?.id ?? all[0].id;
  const withHours = find(place => !!place.hours && place.category === "makan");
  const withoutHours = find(place => !place.hours && place.category !== "atm");
  const atm = find(place => place.category === "atm");
  // A phone about 420 m north-east of the hotel, accurate to 35 m.
  const near = { x: 300, y: -300 };
  const there = fromLocal(center, near);
  const meters = Math.round(Math.hypot(near.x, near.y));

  if (state === "beranda" || state === "saya") {
    const now = previewTime({ waktu: "pemaparan" });
    const viewer = previewViewer();
    if (state === "beranda") {
      return <>
        <Frame path={mainWamPath.home} now={now} lang={lang}>
          <BerandaScreen data={previewHome(now, viewer, undefined, null, false, lang)} serverNow={now.toISOString()} since={hhmm(new Date(now.getTime() - 120_000).toISOString(), lang)} live={false}
            slots={{ peta: <PetaCard points={all.map(place => place.point)} count={all.length} /> }} />
        </Frame>
        {switcher(state)}
      </>;
    }
    return <>
      <Frame path={mainWamPath.me} now={now} lang={lang}>
        <SayaScreen name={viewer.name} fullName={viewer.fullName} line={profileLine(viewer)} photo={null} room={viewer.room ? roomRow(viewer.room, lang) : null} carbon map mosaic points={3400} />
      </Frame>
      {switcher(state)}
    </>;
  }
  if (state === "detail" || state === "detailluar" || state === "detailtanpa") {
    const now = previewTime({ waktu: "pemaparan" });
    const key = state === "detail" ? "pemaparan" : state === "detailluar" ? "kereta-pulang" : "trekking";
    const session = previewSessions(now).find(item => item.id === sampleSessionIds[key])!;
    const view = sessionView(session, now, previewLog(now), true, lang);
    const found = sessionMapLink(view.place, seedPlaces());
    const mapLink = found ? (found.kind === "peta" ? { href: mainWamPath.map({ place: found.placeId }), external: false } : { href: found.url, external: true }) : null;
    const dimas = samplePeople.dimas;
    const contact = { id: dimas.id, name: dimas.name, role: "Panitia", photo: null, ...contactLinks("0800-0000-0001") };
    return <>
      <Frame path={mainWamPath.session(session.id)} now={now} lang={lang}>
        <SessionSheet view={view} contact={contact} denahHref={mainWamPath.guide("denah-venue")} mapLink={mapLink} closeHref={mainWamPath.agenda()} slots={{}} />
      </Frame>
      {switcher(state)}
    </>;
  }

  const force: PetaForce = {};
  let places = all;
  if (state === "filter") force.filter = "makan";
  if (state === "daftar") force.view = "daftar";
  if (state === "luar") force.outside = true;
  if (state === "kosong") { places = all.filter(place => place.category !== "wisata"); force.filter = "wisata" satisfies PetaFilter; }
  if (state === "sheet") force.sheet = withHours;
  if (state === "sheetjam") force.sheet = withoutHours;
  if (state === "sheetatm") force.sheet = atm;
  if (state === "lokizin") force.locationSheet = "ask";
  if (state === "loktolak") { force.location = { kind: "denied" }; force.locationSheet = "denied"; }
  if (state === "lokluar") { force.location = { kind: "outside", meters: 4200 }; force.locationSheet = "outside"; }
  if (state === "lokaktif") force.location = { kind: "active", point: toLocal(center, there), accuracy: 35, meters };
  if (state === "memuat") force.base = { status: "memuat" };
  if (state === "gagal") force.base = { status: "gagal" };
  if (state === "offline") { force.offline = true; force.sheet = withHours; }

  if (["panitia", "tambah", "luar3", "pusat", "menunggu"].includes(state)) {
    const board = buildAdminPeta({ migrated: state !== "menunggu", rows: state === "menunggu" ? [] : seedPlaces(), center });
    const sheet = state === "tambah" || state === "luar3" ? "tambah" : state === "pusat" ? "pusat" : undefined;
    const link = state === "tambah" ? SAMPLE_LINK_INSIDE : state === "luar3" ? SAMPLE_LINK_FAR : undefined;
    const crumbs = [{ label: "WAM", href: "/admin/wam2026" }, { label: "Untuk peserta" }, { label: "Peta sekitar hotel", href: "/dev-preview/wam2026/peta?layar=panitia" }];
    return <>
      <ConsoleShell theme="admin" area="Admin WAM 2026" storageKey="dev-peta-wam" className={admin.shell} person={{ name: "Admin Contoh", sub: "Werkudara" }}
        groups={[{ label: "Untuk peserta", items: [{ key: "peta", label: "Peta sekitar hotel", href: "/dev-preview/wam2026/peta?layar=panitia" }] }]} current="peta" pageTitle="Peta sekitar hotel">
        <PetaAdmin key={state} initial={board} crumbs={crumbs} previewSheet={sheet} previewLink={link} />
      </ConsoleShell>
      {switcher(state)}
    </>;
  }

  const initialPlace = params.tempat ?? null;
  return <>
    <Frame path={mainWamPath.map()} now={previewTime({ waktu: "pemaparan" })} lang={lang}>
      <PetaScreen key={state} center={center} places={places} initialPlace={initialPlace} force={force} />
    </Frame>
    {switcher(state)}
  </>;
}
