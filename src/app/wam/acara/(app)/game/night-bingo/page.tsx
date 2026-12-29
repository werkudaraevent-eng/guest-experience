import { BingoScreen } from "@/components/main-wam/game/bingo/BingoScreen";
import { ParticipantLiveLink } from "@/components/main-wam/layar/LiveLink";
import { bingoBoard } from "@/lib/server/main-wam/bingo";
import { freeView } from "@/lib/server/main-wam/foto-bebas";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";
export const metadata = { title: "BNS DOSE Experience · WAM", robots: { index: false } };

export default async function BingoPage() {
  const context = await requireMainWamPage("/wam2026/game/night-bingo");
  const [live, board, free] = await Promise.all([liveGames(), bingoBoard(context), freeView(context, "bns")]);
  return <>
    <ParticipantLiveLink game="night-bingo" initial={live.includes("night-bingo")} />
    <BingoScreen initial={board} free={free} />
  </>;
}
