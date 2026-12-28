import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { ChoicesAdmin } from "@/components/admin/wam-acara/pilihan/ChoicesAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { choiceResults } from "@/lib/server/main-wam/pilihan";
import { readMainWamSettings } from "@/lib/server/main-wam/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: `Pilihan peserta · ${WAM_EVENT_ADMIN_LABEL}` };

export default async function ChoicesAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const now = new Date();
  const initial = await readMainWamSettings().then(settings => choiceResults({ viewer: { id: null }, settings }, now)).catch(() => null);
  return <WamAcaraFrame current="pilihan">
    <PageHeader crumbs={wamAcaraCrumbs("pilihan")} title="Pilihan peserta" subtitle="Tampilkan pilihan saat waktunya, lalu lihat siapa memilih apa." />
    <ChoicesAdmin initial={initial} now={now.toISOString()} />
  </WamAcaraFrame>;
}
