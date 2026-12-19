import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader, PageTabs } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { GameAdmin } from "@/components/admin/wam-acara/game/GameAdmin";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { mainWamModuleTabs } from "@/components/admin/wam-acara/tabs";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";
export const metadata = { title: `Game & WLM · ${WAM_EVENT_ADMIN_LABEL}` };

export default async function GameAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  return <WamAcaraFrame current="modul">
    <PageHeader crumbs={wamAcaraCrumbs("game")} title="Game dan WLM" subtitle="Pengelolaan Guess the Spot, Karaoke Battle (9aj), Night Bingo, Wahana Jatim Park 1, Vote, dan kirim poin WLM." />
    <PageTabs tabs={mainWamModuleTabs} current="game" label="Modul acara" />
    <GameAdmin />
  </WamAcaraFrame>;
}
