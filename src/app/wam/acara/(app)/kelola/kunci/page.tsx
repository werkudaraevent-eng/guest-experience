import { LockPanel } from "@/components/main-wam/panitia/LockPanel";
import { ScreenContent } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { allLocks } from "@/lib/server/main-wam/kunci";
import { readMainWamSettingsNow } from "@/lib/server/main-wam/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kunci game · WAM", robots: { index: false } };

/** Every game's lock in one place: which are open now, and Kunci, Ikut jadwal, or Buka. Panitia WAM only. */
export default async function LocksPage() {
  await requireActionPage("kelola", mainWamPath.locksManage);
  const settings = await readMainWamSettingsNow();
  return <ScreenContent><LockPanel initial={await allLocks(settings)} testing={settings.mode === "uji"} /></ScreenContent>;
}
