import { BingoScreen } from "@/components/main-wam/game/bingo/BingoScreen";
import { ParticipantLiveLink } from "@/components/main-wam/layar/LiveLink";
import { bingoBoard } from "@/lib/server/main-wam/bingo";
import { freeView } from "@/lib/server/main-wam/foto-bebas";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";
import { GameGuideScreen } from "@/components/main-wam/game/kunci/GameGuideScreen";
import { RecapLink } from "@/components/main-wam/game/rekap/RecapLinks";
import { LockWatch } from "@/components/main-wam/game/kunci/LockWatch";
import { PracticeNote } from "@/components/main-wam/game/kunci/PracticeNote";
import { lockOf } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";
export const metadata = { title: "BNS Bingo Thriller · WAM", robots: { index: false } };

export default async function BingoPage() {
  const context = await requireMainWamPage("/wam2026/game/night-bingo");
  const lock = await lockOf(context.settings, "night-bingo", context.viewer);
  if (lock.guide) return <><RecapLink game="night-bingo" context={context} /><GameGuideScreen lock={lock} /></>;
  const [live, board, free] = await Promise.all([liveGames(), bingoBoard(context), freeView(context, "bns")]);
  return <>
    <LockWatch game="night-bingo" guide={false} />
    <PracticeNote lock={lock} />
    <RecapLink game="night-bingo" context={context} />
    <ParticipantLiveLink game="night-bingo" initial={live.includes("night-bingo")} />
    <BingoScreen initial={board} free={free} />
  </>;
}
