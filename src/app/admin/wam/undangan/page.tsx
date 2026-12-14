import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PraWamInvitations } from "@/components/admin/wam/PraWamInvitations";
import { WamAdminFrame } from "@/components/admin/wam/WamAdminFrame";
import { WAM_ADMIN_LABEL, wamCrumbs, wamSection } from "@/components/admin/wam/sections";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { inviteOverview } from "@/lib/server/pra-wam/invitation-admin";
import { INVITE_MIGRATION } from "@/lib/server/pra-wam/invite-flag";

export const dynamic = "force-dynamic";
export const metadata = { title: `${wamSection("undangan").label} · ${WAM_ADMIN_LABEL}` };

/** Any admin: Undangan (14 Des 2026), who answered each ITAMxBOD invitation. */
export default async function WamInvitationsPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  return <WamAdminFrame current="undangan" wide>
    <PraWamInvitations overview={await inviteOverview()} migration={INVITE_MIGRATION} crumbs={wamCrumbs("undangan")} title={wamSection("undangan").label} />
  </WamAdminFrame>;
}
