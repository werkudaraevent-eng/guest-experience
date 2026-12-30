import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
import { BingoControlScreen } from "@/components/main-wam/game/bingo/BingoControlScreen";
import { BingoScreen } from "@/components/main-wam/game/bingo/BingoScreen";
import { GtsScreen } from "@/components/main-wam/game/gts/GtsScreen";
import { KaraokeScreen } from "@/components/main-wam/game/karaoke/KaraokeScreen";
import { VoteScreen } from "@/components/main-wam/game/vote/VoteScreen";
import { WahanaScreen } from "@/components/main-wam/game/wahana/WahanaScreen";
import { sampleGtsView } from "@/lib/main-wam/gts";
import { sampleKaraokeView } from "@/lib/main-wam/karaoke";
import { sampleWahanaView } from "@/lib/main-wam/wahana";
import { sampleFreeView } from "@/lib/main-wam/foto-bebas";
import { mainWamPath } from "@/lib/routes";
import { demoBoard } from "@/lib/server/main-wam/bingo";
import { sampleForMe } from "@/lib/server/main-wam/vote";
import { Frame } from "../Frame";
import { previewViewer } from "../sample";

/** The nine thriller rides and the nine action rides the owner chose (29 Dec 2026), with what each photo must show. */
const THRILLER = [
  ["Aero Test", "Arcade", "Lengan besar yang mengayun dan memutar penumpang 360 derajat.", "Minimal 2 anggota naik Aero Test bareng. Foto ekspresi mereka tepat sesudah turun, dengan wahananya terlihat di belakang."],
  ["Matterhorn", "Rides", "Meluncur cepat seperti menuruni lereng gunung bersalju.", "Minimal 2 anggota naik Matterhorn. Foto tim berteriak bareng sesudah turun, dengan wahananya terlihat di belakang."],
  ["Mega Mix", "Arcade", "Diputar dari tiga arah sampai kepala di bawah dan kaki di atas.", "Minimal 2 anggota naik Mega Mix di putaran yang sama. Foto mereka di depan wahana sebelum atau sesudah naik."],
  ["Maze of Horror", "Rides", "Labirin cermin bertema horor.", "Minimal 4 anggota masuk dan keluar bersama dari Maze of Horror. Foto mereka di depan papan nama atau pintu keluarnya."],
  ["Rumah Hantu", "Rides", "Lorong gelap dengan pocong, kuntilanak, dan genderuwo.", "Minimal 4 anggota masuk dan keluar bersama dari Rumah Hantu. Foto wajah mereka di depan papan nama atau pintu keluarnya."],
  ["Berburu Hantu", "Rides", "Naik kereta melewati lorong gelap sambil menembak target hantu.", "Minimal 2 anggota naik kereta Berburu Hantu bareng sampai selesai. Foto mereka di depan pintu masuknya."],
  ["Gravitron", "Rides", "Cakram berkecepatan tinggi yang menekan penumpang ke dindingnya.", "Minimal 2 anggota naik Gravitron. Foto mereka berpose “menempel di dinding” di depan wahana sebelum masuk."],
  ["Drop N’ Twist", "Arcade", "Diangkat ke puncak menara, lalu jatuh sambil berputar.", "Minimal 2 anggota naik Drop N’ Twist. Foto mereka di depan menaranya tepat sesudah turun."],
  ["Flying Swinger", "Rides", "Berputar dan berayun di ketinggian dengan sensasi melayang.", "Minimal 2 anggota naik Flying Swinger. Foto dari bawah saat ayunannya berputar, atau foto mereka di depan wahana sesudah turun."],
] as const;
const ACTION = [
  ["Gyroscope", "Ekstrem", 300], ["Flying Tornado", "Ekstrem", 300], ["Superman Coaster", "Ekstrem", 300],
  ["Himalaya Coaster", "Adrenalin", 220], ["Gold Mining Coaster", "Adrenalin", 220], ["Enterprise Ride", "Adrenalin", 220],
  ["Sky Swinger", "Seru", 150], ["Dragon Coaster", "Seru", 150], ["Scream Tower", "Seru", 150],
] as const;

export const dynamic = "force-dynamic";

/**
 * The five game screens with their Mode demo data (404 in production), to check the look after they were wired to
 * the database (24 Dec 2026): ?g=gts|bingo|bingo-panitia|karaoke|vote|wahana. With ?usul=1: the rides the owner chose (BNS then has the 3x3 board); ?usul=9: with every square sah.
 */
export default async function PreviewGame({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const viewer = previewViewer("peserta");
  const group = { number: 1, name: viewer.group?.name ?? "OPUS" };
  const board = demoBoard({ viewer }, 5);
  const wahana = sampleWahanaView();
  if (params.usul) {
    board.cells = THRILLER.map(([title, category, about, description], i) => ({ id: `u-${i}`, row: Math.floor(i / 3), col: i % 3, category, title, points: 150, description, place: { name: title, about, imageUrl: null }, status: params.usul === "9" || ([3, 4] as number[]).includes(i) ? "sah" : i === 5 ? "ditinjau" : "kosong" }));
    // eslint-disable-next-line react-hooks/purity -- a preview that must show a running clock
    board.hours = { startsAt: new Date(Date.now() - 2 * 3_600_000).toISOString(), endsAt: new Date(Date.now() + 48 * 60_000).toISOString() };
    wahana.rides = ACTION.map(([name, tier, points], i) => ({ ...wahana.rides[0], id: `u-${i}`, name, tier, points, heightReq: "", slotsTaken: i % 3 }));
    // eslint-disable-next-line react-hooks/purity -- a preview that must show a running clock
    const start = Date.now() - 2 * 3_600_000;
    wahana.hours = { startsAt: new Date(start).toISOString(), endsAt: new Date(start + 3.5 * 3_600_000).toISOString() };
  }
  const screens: Record<string, React.ReactNode> = {
    gts: <GtsScreen initial={sampleGtsView(group)} />,
    bingo: <BingoScreen initial={board} free={sampleFreeView("bns")} />,
    "bingo-panitia": <BingoControlScreen initial={{ mode: "demo", hours: board.hours, items: [], reasons: [], sahCells: 42, groups: 6, teams: ([["OPUS", 9], ["HAIKU", 7], ["CARBON", 5], ["NEON", 9], ["ASTRA", 6], ["LUNA", 6]] as const).map(([name, done], i) => ({ number: i + 1, name, done, total: 9, finishedAt: done === 9 ? `2027-01-06T1${1 + (i % 2)}:4${i}:00Z` : null })) }} />,
    karaoke: <KaraokeScreen initial={sampleKaraokeView({ groupName: group.name, isBod: false })} />,
    vote: <VoteScreen initial={sampleForMe()} />,
    wahana: <WahanaScreen initial={wahana} free={sampleFreeView("jtp1")} />,
  };
  const screen = screens[params.g ?? "gts"];
  if (!screen) notFound();
  return <Frame path={mainWamPath.home} now={new Date("2027-01-06T19:45:00+07:00")} lang={previewLang(params)}>{screen}</Frame>;
}
