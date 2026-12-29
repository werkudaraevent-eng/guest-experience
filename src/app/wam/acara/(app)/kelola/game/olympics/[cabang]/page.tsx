import { notFound } from "next/navigation";
import { SportScreen } from "@/components/main-wam/panitia/nilai/SportScreen";
import { canPlay } from "@/lib/main-wam/lomba";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { olympicsBoard } from "@/lib/server/main-wam/nilai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Catat skor · WAM", robots: { index: false } };

/** The matches of one sport: the interns keep the score and the time at the court. */
export default async function SportPage({ params }: { params: Promise<{ cabang: string }> }) {
  const { cabang } = await params;
  await requireActionPage("lapangan", mainWamPath.sportControl(cabang));
  const board = await olympicsBoard();
  const sport = board.sports.find(item => item.id === cabang);
  if (!sport || !canPlay(sport, board.groups)) notFound();
  return <SportScreen initial={board} sportId={sport.id} />;
}
