import { notFound } from "next/navigation";
import { RecapControlScreen } from "@/components/main-wam/game/rekap/RecapControlScreen";
import { recapOfControl } from "@/lib/main-wam/rekap";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { recapBoard } from "@/lib/server/main-wam/rekap";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hasil dan rekap · WAM", robots: { index: false } };

/** Every kelompok's result and photos in one game, and Umumkan rekap (panitia). ?kelompok=1 opens that kelompok. */
export default async function GameResultsPage({ params, searchParams }: { params: Promise<{ game: string }>; searchParams: Promise<{ kelompok?: string }> }) {
  const [{ game: control }, { kelompok }] = await Promise.all([params, searchParams]);
  const game = recapOfControl(control);
  if (!game) notFound();
  await requireActionPage("lapangan", mainWamPath.gameResults(control));
  return <RecapControlScreen initial={await recapBoard(game)} openTeam={Number(kelompok) || null} />;
}
