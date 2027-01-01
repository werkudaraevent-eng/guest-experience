import { FieldHub } from "@/components/main-wam/panitia/FieldHub";
import { KeepScreen } from "@/components/main-wam/shell";
import { fieldViewOf } from "@/lib/main-wam/access";
import { isNavigator } from "@/lib/main-wam/navigator";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { missionSettings } from "@/lib/server/main-wam/misi/read";
import { fieldBoard } from "@/lib/server/main-wam/panitia/lapangan";
import { panitiaHome } from "@/lib/server/main-wam/panitia/summary";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lapangan · WAM", robots: { index: false } };

/**
 * The hub behind the fifth tab (owner, 26 Dec 2026): Lapangan for every Navigator WAM, Monitoring for Panitia WAM.
 * Anyone else: not found. The tools under it keep their own gate ("lapangan" or "kelola").
 */
export default async function FieldPage() {
  const context = await requireActionPage("lapangan", mainWamPath.committee);
  const now = new Date();
  const monitoring = fieldViewOf(context.viewer) === "monitoring";
  const [board, home, missions] = await Promise.all([
    fieldBoard(context, now),
    monitoring ? panitiaHome(context, now).catch(() => null) : null,
    monitoring ? missionSettings().catch(() => null) : null,
  ]);
  return <KeepScreen>
    <FieldHub view={monitoring ? "monitoring" : "lapangan"} initial={board} missions={context.settings.modules.misi} attendance={context.settings.modules.absen} standings={!isNavigator(context.viewer)}
      // The reports are already counted under Perlu dicek.
      attention={home?.attention.filter(item => item.key !== "laporan")} rankingOpen={monitoring ? missions?.leaderboardOpen ?? false : undefined} />
  </KeepScreen>;
}
