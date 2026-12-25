import { PointGuideScreen } from "@/components/main-wam/peserta/saya/PointGuideScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { loadMisi } from "@/lib/server/main-wam/misi/read";
import { readPointRules } from "@/lib/server/main-wam/poin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cara poin dihitung · WAM", robots: { index: false } };

/**
 * Cara poin dihitung, reached only from Misi (owner, 24 Dec 2026): the person's own numbers first (Poin tim and their
 * share, their Misi mandiri), then how points are made, with the numbers Admin set. Module Misi; the gate first.
 */
export default async function PointGuidePage() {
  const context = await requireActionPage("misi", mainWamPath.pointGuide);
  const [{ settings, ...view }, { rules }] = await Promise.all([loadMisi(context, new Date()), readPointRules()]);
  void settings;
  return <KeepScreen><PointGuideScreen rules={rules} figures={{
    team: view.group?.name ?? null,
    teamPoints: (view.groupPoints?.kelompok ?? 0) + (view.groupPoints?.mandiri ?? 0),
    share: view.groupShare ?? 0,
    mine: view.misiPoints ?? 0,
  }} /></KeepScreen>;
}
