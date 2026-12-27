import { LiveSwitches } from "@/components/main-wam/layar/LiveSwitches";
import { ScreenContent } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lihat live · WAM", robots: { index: false } };

/** Which games show Lihat live to participants. The games' controls open from Lapangan and Monitoring themselves. */
export default async function LiveSwitchesPage() {
  await requireActionPage("kelola", mainWamPath.liveManage);
  return <ScreenContent><LiveSwitches initial={await liveGames()} /></ScreenContent>;
}
