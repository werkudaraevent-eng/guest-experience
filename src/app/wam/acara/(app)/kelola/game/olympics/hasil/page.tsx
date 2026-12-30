import { RecapControlScreen } from "@/components/main-wam/game/rekap/RecapControlScreen";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { recapBoard } from "@/lib/server/main-wam/rekap";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hasil dan rekap · WAM", robots: { index: false } };

/** The page of game/[game]/hasil for Gelanggang Nusantara: without its own folder, game/olympics/[cabang] would read "hasil" as a sport. */
export default async function OlympicsResultsControlPage({ searchParams }: { searchParams: Promise<{ kelompok?: string }> }) {
  const { kelompok } = await searchParams;
  await requireActionPage("lapangan", mainWamPath.gameResults("olympics"));
  return <RecapControlScreen initial={await recapBoard("olympics")} openTeam={Number(kelompok) || null} />;
}
