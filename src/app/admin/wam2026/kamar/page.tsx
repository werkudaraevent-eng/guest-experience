import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { RoomsEditor } from "@/components/admin/wam-acara/isi/RoomsEditor";
import { stayLine } from "@/components/admin/wam-acara/isi/stay";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { adminRooms } from "@/lib/server/main-wam/admin/rooms";
import { readMainWamSettingsNow } from "@/lib/server/main-wam/settings";
import { hrUnlocked } from "@/lib/server/pra-wam/hr-lock";
import { stayBoard } from "@/lib/server/pra-wam/stay";
import { mainWamAdminPath } from "@/lib/routes";

export const dynamic = "force-dynamic";
export const metadata = { title: `Kamar · ${WAM_EVENT_ADMIN_LABEL}` };

/**
 * Admin WAM 2026 → Kamar, the one place for rooms since 24 Dec 2026 (owner: "harusnya taro di WAM
 * saja"; Kuesioner → Kamar only points here). The pairing reads the stay answers, so it needs Data
 * HR open, as the Kuesioner page did (hrUnlocked, open for every admin session); lantai and catatan
 * come from Main WAM (adminRooms).
 */
export default async function KamarAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const [details, settings, unlock] = await Promise.all([adminRooms(), readMainWamSettingsNow(), hrUnlocked()]);
  const board = unlock ? await stayBoard(unlock) : null;
  return <WamAcaraFrame current="kamar">
    <RoomsEditor board={board} details={details} numbersShared={settings.moduleConfig.nomorKamar === true} eventEnd={settings.event.endDate} stay={stayLine(settings.event)} infoHref={mainWamAdminPath.eventInfo}
      crumbs={wamAcaraCrumbs("kamar")} title="Kamar" />
  </WamAcaraFrame>;
}
