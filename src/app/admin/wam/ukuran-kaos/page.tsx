import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PraWamShirts } from "@/components/admin/wam/PraWamShirts";
import { WamAdminFrame } from "@/components/admin/wam/WamAdminFrame";
import { WAM_ADMIN_LABEL, wamCrumbs, wamSection } from "@/components/admin/wam/sections";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { SHIRT_MIGRATION, readShirtWindow, shirtOverview } from "@/lib/server/pra-wam/shirt-size";

export const dynamic = "force-dynamic";
export const metadata = { title: `${wamSection("kaos").label} · ${WAM_ADMIN_LABEL}` };

/** Any admin: Ukuran kaos (17 Des 2026), the count per size for the order and who has not chosen. */
export default async function WamShirtsPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  return <WamAdminFrame current="kaos" wide>
    <PraWamShirts overview={await shirtOverview()} window={await readShirtWindow()} nowIso={new Date().toISOString()} migration={SHIRT_MIGRATION} crumbs={wamCrumbs("kaos")} title={wamSection("kaos").label} />
  </WamAdminFrame>;
}
