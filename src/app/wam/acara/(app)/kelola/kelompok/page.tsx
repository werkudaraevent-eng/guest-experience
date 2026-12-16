import { GroupsPanitia } from "@/components/main-wam/panitia/Groups";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { groupsBoard } from "@/lib/server/main-wam/panitia/groups";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kelompok · WAM", robots: { index: false } };

/** K09 Kelompok: the kelompok, their names and koordinator, and who moves where. Panitia and Admin WAM only (KONTRAK 49). */
export default async function KelompokPage() {
  await requireActionPage("kelola", mainWamPath.groupsManage);
  return <GroupsPanitia {...await groupsBoard()} />;
}
