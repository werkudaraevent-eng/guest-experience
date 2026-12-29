import { TeamPointsScreen } from "@/components/main-wam/peserta/kelompok/TeamPointsScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { teamPointSources } from "@/lib/server/main-wam/poin-kelompok";

export const dynamic = "force-dynamic";
export const metadata = { title: "Poin kelompok · WAM", robots: { index: false } };

/** Poin kelompok (owner, 29 Dec 2026): how the team's points are counted, with the numbers Admin set. The gate first. */
export default async function TeamPointsPage() {
  const { settings } = await requireMainWamPage(mainWamPath.teamPoints);
  return <KeepScreen><TeamPointsScreen sources={await teamPointSources(settings.modules, settings.moduleConfig.spill)} /></KeepScreen>;
}
