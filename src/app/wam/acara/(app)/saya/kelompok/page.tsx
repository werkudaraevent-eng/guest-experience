import { Users } from "lucide-react";
import { KeepScreen, ScreenContent } from "@/components/main-wam/shell";
import { EmptyState } from "@/components/main-wam/ui";
import { KelompokScreen } from "@/components/main-wam/peserta/kelompok/KelompokScreen";
import { TEAM_ROLES } from "@/lib/main-wam/peran-tim";
import { SAMPLE_GROUPS_V2 } from "@/lib/main-wam/sample-v2";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { myTeamPhoto } from "@/lib/server/main-wam/kelompok-foto";
import { mainWamPeople } from "@/lib/server/main-wam/people";
import { listGroups } from "@/lib/server/main-wam/read";

export const dynamic = "force-dynamic";
/** What is here seldom changes: a tap within five minutes shows it without asking the server (KeepScreen, `freshFor`), unless something changed. */
export const unstable_dynamicStaleTime = 300;
export const metadata = { title: "Kelompokku · WAM", robots: { index: false } };

export default async function KelompokPage() {
  const context = await requireMainWamPage("/wam2026/saya/kelompok");
  const { viewer, settings } = context;
  const groups = await listGroups().catch(() => ({ data: [], migrated: false }));
  const mine = viewer.group ? groups.data.find(g => g.id === viewer.group?.id) : null;
  if (mine && mine.members.length > 0) {
    // The team photo fails soft (before migration 202612240001: no photo, and the button says it waits).
    const [byId, photo] = await Promise.all([mainWamPeople().catch(() => null), myTeamPhoto(mine.id)]);
    return <KeepScreen freshFor={unstable_dynamicStaleTime * 1000}><KelompokScreen group={{
      number: mine.number,
      name: mine.name,
      // Empty or absent before migration 202612230002: the screen then hides these pieces.
      tagline: mine.tagline, specialization: mine.specialization, motto: mine.motto,
      meId: viewer.id,
      photo,
      members: mine.members.map(m => {
        const p = byId?.get(m.employeeId);
        return { id: m.employeeId, name: p?.name ?? "Peserta", department: p?.department ?? "", role: m.teamRole };
      }),
    }} /></KeepScreen>;
  }
  // Mode demo only: the sample kelompok. Otherwise a person without a kelompok (panitia, BOD) sees that plainly.
  if (!settings.moduleConfig.demo) {
    return <KeepScreen freshFor={unstable_dynamicStaleTime * 1000}><ScreenContent><EmptyState icon={<Users />} title="Kamu belum masuk kelompok">Kelompok WAM berlaku untuk peserta. Hubungi panitia kalau kamu seharusnya ada di salah satu tim.</EmptyState></ScreenContent></KeepScreen>;
  }
  const sample = SAMPLE_GROUPS_V2[0];
  // Placeholder identity and roles, plainly marked as sample text (the real ones come from Admin WAM 2026, Kelompok).
  return <KeepScreen freshFor={unstable_dynamicStaleTime * 1000}><KelompokScreen group={{
    number: sample.number,
    name: sample.name,
    tagline: "Contoh tagline tim", specialization: "Contoh spesialisasi", motto: "Contoh motto tim",
    meId: sample.members[2]?.id,
    members: sample.members.map((m, index) => ({ id: m.id, name: m.name, department: m.department, role: TEAM_ROLES[index % TEAM_ROLES.length] })),
    sample: true,
  }} /></KeepScreen>;
}
