import { KelompokScreen } from "@/components/main-wam/peserta/kelompok/KelompokScreen";
import { SAMPLE_GROUPS_V2 } from "@/lib/main-wam/sample-v2";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { mainWamPeople } from "@/lib/server/main-wam/people";
import { listGroups } from "@/lib/server/main-wam/read";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kelompokku · WAM", robots: { index: false } };

export default async function KelompokPage() {
  const context = await requireMainWamPage("/wam2026/saya/kelompok");
  const { viewer, settings } = context;
  const groups = await listGroups().catch(() => ({ data: [], migrated: false }));
  const mine = viewer.group ? groups.data.find(g => g.id === viewer.group?.id) : null;
  if (mine && mine.members.length > 0) {
    const byId = await mainWamPeople().catch(() => null);
    return <KelompokScreen group={{
      number: mine.number,
      name: mine.name,
      members: mine.members.map(m => {
        const p = byId?.get(m.employeeId);
        return { id: m.employeeId, name: p?.name ?? "Peserta", department: p?.department ?? "" };
      }),
    }} />;
  }
  const sample = SAMPLE_GROUPS_V2[0];
  return <KelompokScreen group={{
    number: sample.number,
    name: sample.name,
    members: sample.members.map(m => ({ id: m.id, name: m.name, department: m.department })),
    sample: settings.moduleConfig.demo || true,
  }} />;
}
