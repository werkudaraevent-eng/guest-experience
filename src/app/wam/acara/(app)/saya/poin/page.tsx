import { PointHistoryScreen, type TeamPoints } from "@/components/main-wam/peserta/saya/PointHistoryScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { moduleAllows } from "@/lib/main-wam/access";
import { NO_POINT_PARTS } from "@/lib/main-wam/poin";
import { SAMPLE_POIN } from "@/lib/main-wam/sample-v2";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage, type MainWamContext } from "@/lib/server/main-wam/gate";
import { loadMisi } from "@/lib/server/main-wam/misi/read";
import { pointHistory } from "@/lib/server/main-wam/poin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rincian poin · WAM", robots: { index: false } };

/** The kelompok's points from Misi, the same figures as the Misi page; none without Misi or without a kelompok. */
async function teamPoints(context: MainWamContext): Promise<TeamPoints | null> {
  if (!moduleAllows(context.viewer, "misi", context.settings.modules)) return null;
  const view = await loadMisi(context, new Date());
  if (view.sample) return { name: SAMPLE_POIN.team, kelompok: SAMPLE_POIN.kelompok, mandiri: SAMPLE_POIN.mandiri, sample: true };
  return view.group && view.groupPoints ? { name: view.group.name, kelompok: view.groupPoints.kelompok, mandiri: view.groupPoints.mandiri } : null;
}

/** Rincian poin (from the points on Misi): what the person's points and the kelompok's are made of, and the person's own rows. The gate first. */
export default async function PointHistoryPage() {
  const context = await requireMainWamPage(mainWamPath.pointHistory);
  const [history, team] = await Promise.all([
    pointHistory(context.viewer.id).catch(() => ({ rows: [], total: 0, parts: NO_POINT_PARTS, migrated: false })),
    teamPoints(context).catch(() => null),
  ]);
  return <KeepScreen><PointHistoryScreen rows={history.rows} total={history.total} parts={history.parts} team={team} migrated={history.migrated} /></KeepScreen>;
}
