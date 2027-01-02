import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DevFrame } from "@/components/main-wam/dev/DevFrame";
import { BerandaScreen } from "@/components/main-wam/peserta/beranda/BerandaScreen";
import { AbsenManual } from "@/components/main-wam/panitia/AbsenManual";
import { AnnounceForm, type AnnouncePreview } from "@/components/main-wam/panitia/AnnounceForm";
import { GroupsPanitia } from "@/components/main-wam/panitia/Groups";
import { Moderation } from "@/components/main-wam/panitia/Moderation";
import { CarbonExtras } from "@/components/main-wam/panitia/CarbonExtras";
import { NavigatorCarbonScreen } from "@/components/main-wam/navigator/karbon/NavigatorCarbonScreen";
import { FieldHub } from "@/components/main-wam/panitia/FieldHub";
import { AiLabControlScreen } from "@/components/main-wam/panitia/ai-lab/AiLabControlScreen";
import { ManualScreen } from "@/components/main-wam/panitia/nilai/ManualScreen";
import { OlympicsScreen } from "@/components/main-wam/panitia/nilai/OlympicsScreen";
import { SportScreen } from "@/components/main-wam/panitia/nilai/SportScreen";
import { GatherScreen } from "@/components/main-wam/panitia/titik/GatherScreen";
import { HistoryScreen } from "@/components/main-wam/panitia/titik/HistoryScreen";
import { RundownLive } from "@/components/main-wam/panitia/RundownLive";
import { AbsenSkeleton, AnnounceSkeleton, GroupsSkeleton, ModerationSkeleton, PanitiaSkeleton, RundownSkeleton } from "@/components/main-wam/panitia/Skeletons";
import { RecapControlScreen } from "@/components/main-wam/game/rekap/RecapControlScreen";
import { fieldRecaps } from "@/lib/main-wam/lapangan";
import { sampleRecapBoard } from "@/lib/main-wam/rekap-sample";
import { clock } from "@/lib/main-wam/panitia/format";
import { sampleTime, sampleViewer } from "@/lib/main-wam/sample";
import { mainWamPath } from "@/lib/routes";
import { previewHome } from "../peserta/sample";
import { AbsenStandIn, MomenStandIn } from "../peserta/standins";
import { sampleKelompokVariant } from "@/lib/main-wam/admin/sample-kelompok";
import { PreviewApi } from "./PreviewApi";
import { TabletPreview, type TabletVariant } from "./TabletPreview";
import {
  announcePeople, announceSample, attendanceData, carbonExtraSample, carbonListSample, groupsBoardSample, moderationComments, moderationHidden, moderationReported, manualSample, matchesSample, olympicsSample, fieldAttention, fieldBoardSample, labControlSample, rundownHistory, rundownSessions, sampleDays, tabletSample,
} from "./sample";
import { gatherHistorySample, gatherKnownSample, gatherSample } from "./titik-sample";

export const dynamic = "force-dynamic";

const at = (time: string, date = "2027-01-05") => `${date}T${time}:00+07:00`;

/** Beranda whole, as the app draws it ((app)/page.tsx): agen A's BerandaScreen with its preview data, Absen and Momen as A's stand-ins (audit T-K04). */
function Beranda({ peran, waktu }: { peran: "panitia" | "bod"; waktu: string }) {
  const now = sampleTime(waktu);
  return <BerandaScreen data={previewHome(now, sampleViewer(peran))} serverNow={now.toISOString()} since={clock(now.toISOString())} live={false}
    slots={{ absen: <AbsenStandIn />, momen: <MomenStandIn /> }} />;
}

type Screen = { path: string; peran: string; waktu?: string; body: ReactNode };

/**
 * Area C (panitia) in the real frame, sample data, no sign-in, 404 in production:
 * ?layar=hub|titik|beranda|k02|k05|k05t|k06|k08|k09|karbon|ailab|olympics|nilai &varian=… (see each case). Buttons answer through a stand-in API.
 */
export default async function DevMainWamPanitia({ searchParams }: { searchParams: Promise<{ layar?: string; varian?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { layar = "hub", varian = "" } = await searchParams;
  const screens: Record<string, () => Screen> = {
    // K01, the fifth tab's hub (Monitoring). ?varian=lapangan (as a Navigator WAM sees it), tenang (nothing on or waiting), memuat.
    hub: () => varian === "memuat"
      ? { path: mainWamPath.committee, peran: "panitia", waktu: "panitia", body: <PanitiaSkeleton /> }
      : { path: mainWamPath.committee, peran: "panitia", waktu: "panitia", body:
        varian === "lapangan" || varian === "rekap" ? <FieldHub view="lapangan" initial={{ ...fieldBoardSample(varian === "rekap"), ...(varian === "rekap" && { recaps: fieldRecaps(["night-bingo"]) }) }} />
          : <FieldHub view="monitoring" initial={fieldBoardSample(varian === "tenang")} attention={varian === "tenang" ? [] : fieldAttention} rankingOpen={false} /> },
    // Titik kumpul: a point that is on. ?varian=siap (saved places, none on), kosong (none saved yet), rekap (everyone over the finished ones).
    titik: () => varian === "rekap" ? { path: mainWamPath.gatherHistory, peran: "panitia", body: <HistoryScreen data={gatherHistorySample()} /> } : ({ path: mainWamPath.gatherManage, peran: "panitia", body: <GatherScreen initial={gatherSample(varian === "siap" || varian === "kosong" ? varian : "aktif")} known={gatherKnownSample} /> }),
    // Beranda of a panitia: the same as a peserta's, no card of the tools.
    beranda: () => ({ path: mainWamPath.home, peran: "panitia", waktu: "panitia", body: <Beranda peran="panitia" waktu="panitia" /> }),
    k02: () => {
      if (varian === "memuat") return { path: mainWamPath.rundownLive(2), peran: "panitia", body: <RundownSkeleton /> };
      const variant = varian === "disimpan" || varian === "tanpa-kabar" ? "disimpan" : varian === "silent-dibuka" ? "silent-dibuka" : "awal";
      const now = varian === "silent-dibuka" ? at("14:40") : varian ? at("10:20") : at("10:15");
      const toast = varian === "disimpan" ? { text: "Kabar terkirim ke 122 orang", tone: "success" as const } : varian === "tanpa-kabar" ? { text: "Jadwal tersimpan", tone: "success" as const } : undefined;
      return { path: mainWamPath.rundownLive(2), peran: "panitia", body: <PreviewApi toast={toast}>
        <RundownLive migrated={varian !== "migrasi"} day={2} days={sampleDays(2, mainWamPath.rundownLive)} sessions={varian === "kosong" ? [] : rundownSessions(variant)}
          history={rundownHistory} recipients={122} now={now} me="Dimas" />
      </PreviewApi> };
    },
    k05: () => {
      if (varian === "memuat") return { path: mainWamPath.attendanceManual(), peran: "panitia", body: <AbsenSkeleton /> };
      const data = attendanceData(varian === "kosong");
      return { path: mainWamPath.attendanceManual(), peran: "panitia", body: <PreviewApi rows={data.rows}>
        <AbsenManual {...data} initialTab={varian === "hadir" ? "hadir" : "belum"} />
      </PreviewApi> };
    },
    // K05b Absen mode tablet, a fake camera with made-up faces. ?varian=intro, ditolak, tanpa-wajah, belum-terdaftar, offline, belum-dibuka, ditutup, tanpa-sesi.
    k05t: () => {
      const data = tabletSample(varian === "belum-dibuka" ? "belum" : varian === "ditutup" ? "tutup" : "buka", varian === "tanpa-sesi");
      return { path: mainWamPath.attendanceTablet(), peran: "panitia", body: <TabletPreview data={data} rows={data.rows} variant={varian as TabletVariant} /> };
    },
    // K06 Kirim pengumuman. ?varian=memuat, terkirim (toast), riwayat (the sent list), pilih (Pilih orang, the picker open with a few chosen),
    // banyak (40 chosen, picker open), cari (picker searching), tanpa-hp (nobody has a phone on), siapa (who is bell only), hasil (what a send reached), nama (Sebut nama on in the title),
    // hasil-gagal (some phones failed), hasil-tanpa-kunci (the server has no push keys).
    k06: () => {
      if (varian === "memuat") return { path: mainWamPath.announce, peran: "panitia", body: <AnnounceSkeleton /> };
      const everyone = announcePeople.map(person => person.id);
      const noPhones = varian === "tanpa-hp" || varian === "hasil-tanpa-kunci";
      const data = noPhones ? { ...announceSample, people: announcePeople.map(person => ({ ...person, phone: false })) } : announceSample;
      const bell = data.people.filter(person => !person.phone).length;
      const reached = (sent: number, failed: number) => ({ sent, failed, removed: 0, people: 122, withoutPhone: data.people.filter(person => !person.phone).map(person => person.id), ready: varian !== "hasil-tanpa-kunci", dropped: 0 });
      const preview: AnnouncePreview | undefined = {
        pilih: { type: "orang" as const, open: "pilih" as const, chosen: everyone.slice(2, 5) },
        banyak: { type: "orang" as const, open: "pilih" as const, chosen: everyone.slice(0, 40) },
        cari: { type: "orang" as const, open: "pilih" as const, chosen: everyone.slice(30, 33), query: "coe" },
        "tanpa-hp": { type: "orang" as const, chosen: everyone.slice(0, 12), title: "Kumpul di pos", body: "Bawa kartu nama dan botol minum." },
        nama: { title: "{nama}, bus berangkat 10 menit lagi", body: "Kumpul di lobi sekarang, ya. Bawa kartu nama dan botol minum." },
        siapa: { type: "orang" as const, chosen: everyone.slice(0, 20), open: "siapa" as const },
        hasil: { open: "hasil" as const, result: { count: 122, delivery: reached(Math.round((122 - bell) * 1.3), 3) } },
        "hasil-gagal": { open: "hasil" as const, result: { count: 122, delivery: reached(80, 11) } },
        "hasil-tanpa-kunci": { open: "hasil" as const, result: { count: 122, delivery: reached(0, 0) } },
      }[varian];
      const sentWith = varian.startsWith("hasil") ? announceSample.sent.map((item, index) => index === 0 && preview?.result?.delivery ? { ...item, delivery: preview.result.delivery } : item) : announceSample.sent;
      return { path: mainWamPath.announce, peran: "panitia", body: <PreviewApi toast={varian === "terkirim" ? { text: "Terkirim ke 122 orang", tone: "success" } : undefined}>
        <AnnounceForm {...data} sent={["terkirim", "riwayat", "siapa"].includes(varian) || varian.startsWith("hasil") ? sentWith : []} now={at("10:28")} preview={preview} />
      </PreviewApi> };
    },
    k08: () => varian === "memuat"
      ? { path: mainWamPath.moderation(), peran: "panitia", body: <ModerationSkeleton /> }
      : { path: mainWamPath.moderation(), peran: "panitia", body: <PreviewApi>
        <Moderation migrated now={at("10:16")} reported={varian === "kosong" ? [] : moderationReported} hidden={moderationHidden} comments={varian === "kosong" ? undefined : moderationComments} tab={varian === "disembunyikan" ? "disembunyikan" : "dilaporkan"} />
      </PreviewApi> },
    // K09 Kelompok. ?varian=memuat, kosong (none saved yet), belum (not set up), galat (every save fails), ukuran (two kelompok outside 5 to 7).
    k09: () => {
      if (varian === "memuat") return { path: mainWamPath.groupsManage, peran: "panitia", body: <GroupsSkeleton /> };
      const board = groupsBoardSample(varian === "kosong" ? "kosong" : varian === "belum" ? "belum" : "isi");
      const groups = varian === "ukuran" ? sampleKelompokVariant("ukuran") : board.groups;
      return { path: mainWamPath.groupsManage, peran: "panitia", body: <PreviewApi groups={groups} failGroups={varian === "galat" ? "Server belum dapat menyimpan. Coba lagi sebentar." : undefined}>
        <GroupsPanitia {...board} groups={groups} />
      </PreviewApi> };
    },
    // Kelola, Jejak karbon: Tambahan acara above the list. ?varian=kosong, menunggu, or makan | perjalanan | sampah (the sheet open).
    karbon: () => {
      const kind = (["makan", "perjalanan", "sampah"] as const).find(value => value === varian);
      const extras = { ...carbonExtraSample, ...(varian === "kosong" ? { rows: [] } : varian === "menunggu" ? { rows: [], storage: "waiting" as const } : {}) };
      return { path: mainWamPath.carbonManage, peran: "panitia", body: <NavigatorCarbonScreen initial={carbonListSample} top={<CarbonExtras initial={extras} canEdit initialSheet={kind} />} /> };
    },
    // Gelanggang Nusantara, one sport after another. ?varian=kosong, selesai, or none (two of three sports filled in).
    // AI Lab, run by the interns and the panitia. ?varian=belum, tutup, rahasia (the spill still closed).
    ailab: () => ({ path: mainWamPath.gameControl("ai-lab"), peran: "panitia", body: <AiLabControlScreen initial={labControlSample(varian === "belum" || varian === "tutup" ? varian : "buka", varian === "rahasia")} live={false} /> }),
    olympics: () => ({ path: mainWamPath.gameControl("olympics"), peran: "panitia", body: <OlympicsScreen initial={olympicsSample(varian === "kosong" ? 0 : varian === "selesai" ? 3 : 2)} manages /> }),
    // Hasil dan rekap satu game. ?varian=jalan (one kelompok done early), habis (time is up, photos still waiting), selesai, diumumkan; -buka opens a kelompok's photos.
    rekap: () => {
      const [state, open] = varian.split("-");
      return { path: mainWamPath.gameResults("bingo"), peran: "panitia", body: <RecapControlScreen initial={sampleRecapBoard("night-bingo", (["jalan", "habis", "selesai", "diumumkan"] as const).find(item => item === state) ?? "selesai")} openTeam={open ? 1 : null} /> };
    },
    // The matches of one sport. ?varian=badminton (over), renang (not begun), or none (basket, being played).
    skor: () => { const sportId = varian === "badminton" || varian === "renang" ? varian : "basket"; return { path: mainWamPath.sportControl(sportId), peran: "panitia", body: <SportScreen initial={matchesSample()} sportId={sportId} /> }; },
    nilai: () => ({ path: mainWamPath.manualPoints, peran: "panitia", body: <ManualScreen initial={manualSample} /> }),
  };
  const screen = (screens[layar] ?? screens.hub)();
  return <DevFrame path={screen.path} peran={screen.peran} waktu={screen.waktu}>{screen.body}</DevFrame>;
}
