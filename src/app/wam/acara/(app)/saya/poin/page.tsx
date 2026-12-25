import { PointHistoryScreen } from "@/components/main-wam/peserta/saya/PointHistoryScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { pointHistory, readPointRules } from "@/lib/server/main-wam/poin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Riwayat poin · WAM", robots: { index: false } };

/** Riwayat poin (Saya → Riwayat poin): the person's own rows and total, and the rules Admin set. The gate first. */
export default async function PointHistoryPage() {
  const { viewer } = await requireMainWamPage(mainWamPath.pointHistory);
  const [history, { rules }] = await Promise.all([
    pointHistory(viewer.id).catch(() => ({ rows: [], total: 0, migrated: false })),
    readPointRules(),
  ]);
  return <KeepScreen><PointHistoryScreen rows={history.rows} total={history.total} migrated={history.migrated} rules={rules} /></KeepScreen>;
}
