import { notFound } from "next/navigation";
import { RecapScreen, RecapWaiting } from "@/components/main-wam/game/rekap/RecapScreen";
import { isRecapGame, RECAP_TITLES } from "@/lib/main-wam/rekap";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { recapView } from "@/lib/server/main-wam/rekap";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rekap game · WAM", robots: { index: false } };

/** How a game ended, from Umumkan rekap on. It opens also when the game itself is locked again: nothing of a game to come is in it. */
export default async function GameRecapPage({ params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  if (!isRecapGame(game)) notFound();
  const view = await recapView(await requireMainWamPage(mainWamPath.gameRecap(game)), game);
  return view ? <RecapScreen view={view} /> : <RecapWaiting title={RECAP_TITLES[game]} />;
}
