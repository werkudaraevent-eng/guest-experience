import { notFound } from "next/navigation";
import { LiveScreen } from "@/components/main-wam/layar/LiveScreen";
import { isLayarGame } from "@/lib/main-wam/layar";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { layarView } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lihat live · WAM", robots: { index: false } };

/** Lihat live: a game's big screen on the participant's phone (Guess the Spot, Karaoke, Night Bingo, Wahana, Vote). */
export default async function GameLivePage({ params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  if (!isLayarGame(game)) notFound();
  await requireMainWamPage(mainWamPath.gameLive(game));
  return <LiveScreen key={game} initial={await layarView(game)} feedUrl={mainWamApi.layar(game)} />;
}
