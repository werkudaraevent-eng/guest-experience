import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { BerandaScreen } from "@/components/main-wam/peserta/beranda/BerandaScreen";
import { hhmm } from "@/lib/main-wam/peserta/format";
import type { Lang } from "@/lib/main-wam/i18n";
import { mainWamPath } from "@/lib/routes";
import { BerandaSkeleton } from "@/components/main-wam/peserta/Skeletons";
import { announcementCandidates, EMPTY_SLIDES, homeCardView } from "@/lib/main-wam/peserta/home";
import { previewHome, previewTime, previewViewer, type PreviewCard } from "../sample";
import { AbsenStandIn } from "../standins";
import { uploadedByText } from "@/lib/main-wam/momen/stack";
import { demoPicture } from "@/lib/main-wam/momen/viewer";
import { MomenCard } from "@/components/main-wam/momen/BerandaMomen";
import { CarbonCard } from "@/components/main-wam/peserta/karbon/CarbonCard";
import { carbonPageView } from "@/lib/main-wam/peserta/carbon-saya";
import { sampleCarbon, samplePersonalCarbon } from "@/lib/main-wam/peserta/sample";
import { MozaikPart } from "@/components/main-wam/momen/BerandaMozaik";
import { letterCells } from "@/lib/main-wam/momen/mosaic";
import { number } from "@/lib/main-wam/i18n";
import { MisiCard } from "@/components/main-wam/misi/MisiCard";
import { BerandaKlasemen } from "@/components/main-wam/peserta/klasemen/BerandaKlasemen";
import { EMPTY_SCORES, type GroupStanding } from "@/lib/main-wam/klasemen";
import { SAMPLE_GROUPS_V2 } from "@/lib/main-wam/sample-v2";
import { PetaCard } from "@/components/main-wam/peta/PetaCard";
import { HOTEL_DEFAULT } from "@/lib/main-wam/peta/geo";
import { participantPlaces } from "@/lib/main-wam/peta/places";
import { seedPlaces } from "@/lib/main-wam/peta/resolve";
import { missionItems, summarize, type MisiView } from "@/lib/main-wam/misi/missions";
import { sampleCompletions, sampleMissions } from "@/lib/main-wam/misi/sample";
import { samplePeople, sampleSessionIds, sampleSettings } from "@/lib/main-wam/sample";

export const dynamic = "force-dynamic";

/**
 * P01/P02 Beranda with sample data, no sign-in, 404 in production:
 * ?waktu=berangkat|pagi|pemaparan|silent|teamBuilding|bod (or ?hari=2&jam=07:10), ?peran=peserta|panitia|bod,
 * ?kartu=pengumuman|silent|voting|berangkat|survei|tanpa (force the contextual card),
 * ?status=memuat|offline|kosong|migrasi|gagal|kumpul (P02__status: a pinned "Kumpul jadi 05.30", a warning),
 * the slide's conditions are real times: ?hari=2&jam=10:05 (three sessions), ?hari=2&jam=06:00 (nothing has ended), ?hari=2&jam=20:30 (a later day: "Sampai jumpa besok"),
 * ?hari=4&jam=16:00 (nothing after it), ?hari=2&jam=22:30 (Hari ini selesai), ?status=kosong (nothing published); ?slide=sendiri: only the Sekarang card (a placeholder on both sides).
 * ?survei=terisi (the survey already sent: no card), ?karbon=mati|belum (Jejak karbon's card: module off, nothing counted yet),
 * ?mozaik=mati (the Mozaik card: module off), ?misi=mati (the Misi card: module off), ?peta=mati (the Sekitar hotel card: module off),
 * ?qr=1 (the QR check-in shown again: "Wajib absen" and the Absen button; the default follows QR_ABSEN_VISIBLE, KONTRAK 41, hidden),
 * ?saat=hminus (before the first day, FigCraft 7672: "21 hari lagi", one KV card with Persiapan berangkat inside it; with ?ceklis=mati it leads to Perjalanan).
 */
/** The Mozaik card with a sample: "WAM 2026" on 50 × 36, most letter cells already holding a photo. */
function MozaikStandIn({ lang }: { lang: Lang }) {
  const cells = letterCells(50, 36, "WAM 2026");
  const letters = [...cells].map((cell, index) => (cell === "." ? -1 : index)).filter(index => index >= 0);
  const filledCells = letters.filter((_, position) => position % 10 < 7);
  const summary = { columns: 50, rows: 36, cells, filledCells, filled: filledCells.length, total: letters.length, mine: 8, migrated: true };
  return <MozaikPart summary={summary} title={lang === "en" ? "Mosaic WAM 2026" : "Mozaik WAM 2026"} filled={number(lang, summary.filled)}
    rest={`${lang === "en" ? "of" : "dari"} ${number(lang, summary.total)} ${lang === "en" ? "photos" : "foto"} · 8 ${lang === "en" ? "yours" : "fotomu"}`} />;
}

/** The Klasemen card with the six sample kelompok and made-up totals: ?poin=nol (no points yet), ?poin=seri (a tie on top); ?tim=1..6|tanpa (my kelompok). */
function klasemenStandIn(mode?: string): GroupStanding[] {
  const totals = mode === "nol" ? [0, 0, 0, 0, 0, 0] : mode === "seri" ? [1400, 1080, 1400, 910, 1290, 640] : [1570, 1080, 1330, 910, 1190, 640];
  return SAMPLE_GROUPS_V2.slice(0, 6).map((group, index) => ({ id: group.id, number: group.number, name: group.name, members: [], scores: { ...EMPTY_SCORES, misi: totals[index] } }));
}

/** The Misi card with sample missions (3.400 points, the next one open). */
function misiStandIn(now: Date, mode?: string): React.ReactNode {
  if (mode === "mati") return null;
  const me = samplePeople.rani.id;
  const items = missionItems(sampleMissions, sampleCompletions(me), { sessions: [], settings: { defaultRadiusM: 50 }, now });
  const view: MisiView = { migrated: true, sample: true, items, summary: summarize(items), points: 3400, place: { rank: 7, of: 118 }, leaderboardOpen: true, taggedIn: [] };
  return <MisiCard view={view} />;
}

export default async function PreviewBeranda({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const now = previewTime(params);
  const lang = previewLang(params);
  const viewer = previewViewer(params.peran);
  if (params.status === "memuat") return <Frame path={mainWamPath.home} peran={params.peran} now={now} lang={lang}><BerandaSkeleton /></Frame>;
  const settings = sampleSettings();
  const base = previewHome(now, viewer, params.ceklis === "mati" ? { ...settings, modules: { ...settings.modules, ceklis: false } } : settings, (params.kartu as PreviewCard | undefined) ?? null, params.survei === "terisi", lang, params.qr === "1" ? true : undefined);
  const alone = params.slide === "sendiri" ? { ...base, slides: EMPTY_SLIDES } : base;
  const data = params.status === "kosong" ? { ...alone, now: { kind: "kosong" as const }, slides: EMPTY_SLIDES, card: null }
    : params.status === "migrasi" ? { ...alone, migrated: false, card: null }
      : params.status === "gagal" ? { ...alone, failed: true }
        : params.status === "kumpul" ? { ...alone, card: gatheringMoved(now, lang) }
          : alone;
  return <Frame path={mainWamPath.home} peran={params.peran} now={now} lang={lang} unread={params.waktu === "berangkat" ? 0 : 3}>
    <BerandaScreen data={data} serverNow={now.toISOString()} since={hhmm(new Date(now.getTime() - 2 * 60_000).toISOString(), lang)} live={false} forceOffline={params.status === "offline"}
      slots={{ absen: <AbsenStandIn home qr={params.qr === "1" ? true : undefined} />, misi: misiStandIn(now, params.misi),
        klasemen: <BerandaKlasemen open={params.klasemen !== "tutup"} groups={klasemenStandIn(params.poin)} myGroupId={params.tim === "tanpa" ? null : SAMPLE_GROUPS_V2[Number(params.tim ?? 3) - 1]?.id ?? null} />,
        momen: <MomenCard photos={[demoPicture(5), demoPicture(0), demoPicture(2)]} unseen={params.waktu === "berangkat" ? 3 : 12} by={uploadedByText("Sari", "Aula Utama", new Date(now.getTime() - 2 * 60_000).toISOString(), now, lang)} sub={`${params.waktu === "berangkat" ? 3 : 12} foto baru`} runner={false}
          mosaic={params.mozaik === "mati" ? null : <MozaikStandIn lang={lang} />} />,
        peta: params.peta === "mati" ? null : <PetaCard points={participantPlaces(seedPlaces(), HOTEL_DEFAULT).map(place => place.point)} count={participantPlaces(seedPlaces(), HOTEL_DEFAULT).length} />,
        carbon: params.karbon === "mati" ? null : <CarbonCard view={carbonPageView(params.karbon === "belum" ? null : samplePersonalCarbon(), sampleCarbon(), now, lang).mine} /> }} />
  </Frame>;
}

/** P02__status: panitia moved the gathering (a warning, with the schedule icon). */
function gatheringMoved(now: Date, lang: Lang) {
  const until = new Date(now.getTime() + 2 * 3_600_000).toISOString();
  const [card] = announcementCandidates([{
    id: "00000000-0000-4000-8009-000000000010", kind: "pengumuman", title: "Kumpul jadi 05.30", body: "Tadinya 05.45.", createdAt: now.toISOString(),
    readAt: null, link: null, pinnedUntil: until, fromPraWam: false, tone: "warning",
  }], now);
  return card ? homeCardView(card, now, lang) : null;
}
