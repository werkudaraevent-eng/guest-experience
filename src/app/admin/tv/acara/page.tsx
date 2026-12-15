import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { TvAdminFrame } from "@/components/admin/tv/TvAdminFrame";
import { ScreenList } from "@/components/screen/ScreenList";
import { shareUrl } from "@/lib/site-url";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { listScreens, SCREEN_MIGRATION } from "@/lib/server/tv/event-screens";

export const dynamic = "force-dynamic";
export const metadata = { title: "Layar acara · Admin TV" };

/** Layar acara (15 Des 2026): every event screen, a new one, and the way into each one's operator panel. */
export default async function TvEventScreensPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const screens = await listScreens();
  return <TvAdminFrame current="acara">
    <ScreenList initial={screens} origin={shareUrl().origin} migration={SCREEN_MIGRATION} />
  </TvAdminFrame>;
}
