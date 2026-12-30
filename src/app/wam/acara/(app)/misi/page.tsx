import { GameGuideScreen } from "@/components/main-wam/game/kunci/GameGuideScreen";
import { LockWatch } from "@/components/main-wam/game/kunci/LockWatch";
import { MisiScreen } from "@/components/main-wam/misi/MisiScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { lockOf } from "@/lib/server/main-wam/kunci";
import { loadMisi } from "@/lib/server/main-wam/misi/read";

export const dynamic = "force-dynamic";
export const metadata = { title: "Misi · WAM", robots: { index: false } };

/** Misi: my points, my place, the missions and their sheets. Module Misi; not for BOD (404, like the module off). The gate first. */
export default async function MissionsPage() {
  const context = await requireActionPage("misi", mainWamPath.missions);
  const lock = await lockOf(context.settings, "misi", context.viewer);
  if (lock.guide) return <KeepScreen><GameGuideScreen lock={lock} /></KeepScreen>;
  const { settings, ...view } = await loadMisi(context, new Date());
  void settings;
  return <KeepScreen><LockWatch game="misi" guide={false} /><MisiScreen view={view} /></KeepScreen>;
}
