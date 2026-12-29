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

export const dynamic = "force-dynamic";

/**
 * The five game screens with their Mode demo data (404 in production), to check the look after they were wired to
 * the database (24 Dec 2026): ?g=gts|bingo|karaoke|vote|wahana. BNS with ?papan=3: the 3x3 board.
 */
export default async function PreviewGame({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const viewer = previewViewer("peserta");
  const group = { number: 1, name: viewer.group?.name ?? "OPUS" };
  const board = demoBoard({ viewer }, 5);
  if (params.papan === "3") board.cells = board.cells.filter(cell => cell.row < 3 && cell.col < 3);
  const screens: Record<string, React.ReactNode> = {
    gts: <GtsScreen initial={sampleGtsView(group)} />,
    bingo: <BingoScreen initial={board} free={sampleFreeView("bns")} />,
    karaoke: <KaraokeScreen initial={sampleKaraokeView({ groupName: group.name, isBod: false })} />,
    vote: <VoteScreen initial={sampleForMe()} />,
    wahana: <WahanaScreen initial={sampleWahanaView()} free={sampleFreeView("jtp1")} />,
  };
  const screen = screens[params.g ?? "gts"];
  if (!screen) notFound();
  return <Frame path={mainWamPath.home} now={new Date("2027-01-06T19:45:00+07:00")} lang={previewLang(params)}>{screen}</Frame>;
}
