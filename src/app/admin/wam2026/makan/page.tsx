import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { MealsAdmin } from "@/components/admin/wam-acara/makan/MealsAdmin";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { PageHeader } from "@/components/console";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { mealsBoard } from "@/lib/server/main-wam/makan";
import { readMainWamSettingsNow } from "@/lib/server/main-wam/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: `Menu makan · ${WAM_EVENT_ADMIN_LABEL}` };

/** Admin WAM 2026 → Menu makan: show or hide the meal vote, until when, how many of each dish, and who picked what. */
export default async function MealsAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const initial = await readMainWamSettingsNow().then(settings => mealsBoard(settings, new Date())).catch(() => null);
  return <WamAcaraFrame current="makan">
    <PageHeader crumbs={wamAcaraCrumbs("makan")} title="Menu makan" subtitle="Vote menu makan Day 1, Day 2, dan Day 4." />
    <MealsAdmin initial={initial} />
  </WamAcaraFrame>;
}
