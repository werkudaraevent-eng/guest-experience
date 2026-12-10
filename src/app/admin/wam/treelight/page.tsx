import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PraWamTree } from "@/components/admin/wam/PraWamTree";
import { WamAdminFrame } from "@/components/admin/wam/WamAdminFrame";
import { WAM_ADMIN_LABEL, wamCrumbs, wamSection } from "@/components/admin/wam/sections";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { treeAdminState } from "@/lib/server/pra-wam/tree-lighting";
import { sessionSongs } from "@/lib/server/pra-wam/session-songs";
import { sessionGroups } from "@/lib/server/pra-wam/session-groups";

export const dynamic = "force-dynamic";
export const metadata = { title: `${wamSection("pohon").label} · ${WAM_ADMIN_LABEL}` };

/** Any admin: Christmas Tree Lighting (3 Des 2026): sessions, spots, who takes part, the draw, opening the spots. */
export default async function WamTreePage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  return <WamAdminFrame current="pohon" wide>
    <PraWamTree initial={await treeAdminState()} songs={await sessionSongs().catch(() => undefined)} groups={await sessionGroups().catch(() => undefined)} crumbs={wamCrumbs("pohon")} title={wamSection("pohon").label} />
  </WamAdminFrame>;
}
