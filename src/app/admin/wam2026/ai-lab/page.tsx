import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { AiLabAdmin } from "@/components/admin/wam-acara/ai-lab/AiLabAdmin";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { PageHeader } from "@/components/console";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { labBoard } from "@/lib/server/main-wam/ai-lab";

export const dynamic = "force-dynamic";
export const metadata = { title: `AI Lab · ${WAM_EVENT_ADMIN_LABEL}` };

/** Admin WAM 2026 → AI Lab: the files each kelompok handed in, and when uploads open and close. */
export default async function AiLabAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const initial = await labBoard(new Date()).catch(() => null);
  return <WamAcaraFrame current="lab">
    <PageHeader crumbs={wamAcaraCrumbs("lab")} title="AI Lab" subtitle="File yang diunggah tiap kelompok dari HP mereka." />
    <AiLabAdmin initial={initial} />
  </WamAcaraFrame>;
}
