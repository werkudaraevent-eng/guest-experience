import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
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

/** The nine thriller rides and the nine action rides proposed to the owner (29 Dec 2026): name, category or tier, points. */
const THRILLER = [
  ["Aero Test", "Arcade"], ["Matterhorn", "Rides"], ["Mega Mix", "Arcade"],
  ["Maze of Horror", "Rides"], ["Rumah Hantu", "Rides"], ["Berburu Hantu", "Rides"],
  ["Gravitron", "Rides"], ["Drop N’ Twist", "Arcade"], ["Flying Swinger", "Rides"],
] as const;
const ACTION = [
  ["Gyroscope", "Ekstrem", 300], ["Flying Tornado", "Ekstrem", 300], ["Superman Coaster", "Ekstrem", 300],
  ["Himalaya Coaster", "Adrenalin", 220], ["Gold Mining Coaster", "Adrenalin", 220], ["Enterprise Ride", "Adrenalin", 220],
  ["Sky Swinger", "Seru", 150], ["Dragon Coaster", "Seru", 150], ["Scream Tower", "Seru", 150],
] as const;

export const dynamic = "force-dynamic";

/**
 * The five game screens with their Mode demo data (404 in production), to check the look after they were wired to
 * the database (24 Dec 2026): ?g=gts|bingo|karaoke|vote|wahana. With ?usul=1: the proposed rides (BNS then has the 3x3 board).
 */
export default async function PreviewGame({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const viewer = previewViewer("peserta");
  const group = { number: 1, name: viewer.group?.name ?? "OPUS" };
  const board = demoBoard({ viewer }, 5);
  const wahana = sampleWahanaView();
  if (params.usul) {
    board.cells = THRILLER.map(([title, category], i) => ({ id: `u-${i}`, row: Math.floor(i / 3), col: i % 3, category, title, points: 150, status: ([3, 4] as number[]).includes(i) ? "sah" : i === 5 ? "ditinjau" : "kosong" }));
    wahana.rides = ACTION.map(([name, tier, points], i) => ({ ...wahana.rides[0], id: `u-${i}`, name, tier, points, heightReq: "", slotsTaken: i % 3 }));
    // eslint-disable-next-line react-hooks/purity -- a preview that must show a running clock
    const start = Date.now() - 2 * 3_600_000;
    wahana.hours = { startsAt: new Date(start).toISOString(), endsAt: new Date(start + 3.5 * 3_600_000).toISOString() };
  }
  const screens: Record<string, React.ReactNode> = {
    gts: <GtsScreen initial={sampleGtsView(group)} />,
    bingo: <BingoScreen initial={board} free={sampleFreeView("bns")} />,
    karaoke: <KaraokeScreen initial={sampleKaraokeView({ groupName: group.name, isBod: false })} />,
    vote: <VoteScreen initial={sampleForMe()} />,
    wahana: <WahanaScreen initial={wahana} free={sampleFreeView("jtp1")} />,
  };
  const screen = screens[params.g ?? "gts"];
  if (!screen) notFound();
  return <Frame path={mainWamPath.home} now={new Date("2027-01-06T19:45:00+07:00")} lang={previewLang(params)}>{screen}</Frame>;
}
