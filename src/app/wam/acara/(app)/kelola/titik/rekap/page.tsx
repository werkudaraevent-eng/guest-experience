import { HistoryScreen } from "@/components/main-wam/panitia/titik/HistoryScreen";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { gatherRecap } from "@/lib/server/main-wam/titik";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rekap absen · WAM", robots: { index: false } };

/** Everyone's absen over all finished titik kumpul. Panitia WAM only. */
export default async function GatherHistoryPage() {
  return <HistoryScreen data={await gatherRecap(await requireActionPage("kelola", mainWamPath.gatherHistory))} />;
}
