import { ManualScreen } from "@/components/main-wam/panitia/nilai/ManualScreen";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { manualBoard } from "@/lib/server/main-wam/nilai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nilai manual · WAM", robots: { index: false } };

/** Nilai manual: points typed per kelompok (Panitia WAM only). */
export default async function ManualPage() {
  await requireActionPage("kelola", mainWamPath.manualPoints);
  return <ManualScreen initial={await manualBoard()} />;
}
