import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader, PageTabs } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { GameAdmin } from "@/components/admin/wam-acara/game/GameAdmin";
import { mainWamModuleTabs } from "@/components/admin/wam-acara/tabs";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { loadGameAdmin } from "@/lib/server/main-wam/admin/game";

export const dynamic = "force-dynamic";
export const metadata = { title: `Game dan WLM · ${WAM_EVENT_ADMIN_LABEL}` };

export default async function GameAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const data = await loadGameAdmin();
  return <WamAcaraFrame current="game">
    <PageHeader crumbs={wamAcaraCrumbs("game")} title="Game dan WLM" subtitle="Guess the Spot, Guess the Person, Karaoke Night, BNS Bingo Thriller, Gelanggang Nusantara, Jatim Park Time Bank Race, Vote, dan poin WLM." />
    <PageTabs tabs={mainWamModuleTabs} current="game" label="Game dan WLM" />
    <GameAdmin initial={data} />
  </WamAcaraFrame>;
}
