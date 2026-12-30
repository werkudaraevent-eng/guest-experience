import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { OperasiAdmin } from "@/components/admin/wam-acara/operasi/OperasiAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { loadAward } from "@/lib/server/main-wam/award-night";
import { loadOperasi } from "@/lib/server/main-wam/admin/operasi";
import { awardScreenPath } from "@/lib/server/main-wam/layar";

export const dynamic = "force-dynamic";
export const metadata = { title: `Moderasi & Acara · ${WAM_EVENT_ADMIN_LABEL}` };

export default async function OperasiAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  // A failure shows the page's own notice (OperasiAdmin without data), not a broken page.
  const [initial, award] = await Promise.all([loadOperasi().catch(() => null), awardScreenPath().then(loadAward).catch(() => null)]);
  return <WamAcaraFrame current="operasi">
    <PageHeader crumbs={wamAcaraCrumbs("operasi")} title="Moderasi & Acara" subtitle="Foto dan komentar yang dilaporkan, klasemen dan Awarding Night, WAM Wrapped, dan tugas Navigator WAM." />
    <OperasiAdmin initial={initial} award={award} />
  </WamAcaraFrame>;
}
