import { GatherScreen } from "@/components/main-wam/panitia/titik/GatherScreen";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { gatherBoard, knownPoints } from "@/lib/server/main-wam/titik";

export const dynamic = "force-dynamic";
export const metadata = { title: "Titik kumpul · WAM", robots: { index: false } };

/** Titik kumpul: turn a place on, and see who is there and where the others are. Panitia WAM only. */
export default async function GatherPage() {
  const context = await requireActionPage("kelola", mainWamPath.gatherManage);
  const [board, known] = await Promise.all([gatherBoard(context), knownPoints()]);
  return <GatherScreen initial={board} known={known} />;
}
