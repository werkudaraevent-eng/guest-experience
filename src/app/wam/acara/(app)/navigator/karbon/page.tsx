import { redirect } from "next/navigation";
import { NavigatorCarbonScreen } from "@/components/main-wam/navigator/karbon/NavigatorCarbonScreen";
import { isNavigator } from "@/lib/main-wam/navigator";
import { mainWamPath } from "@/lib/routes";
import { requireModulePage } from "@/lib/server/main-wam/gate";
import { loadNavigatorCarbon } from "@/lib/server/main-wam/navigator/carbon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Jejak karbon peserta · WAM", robots: { index: false } };

/** Navigator WAM → Jejak karbon peserta: who has not filled it, and a way to fill it for them. Navigators only (others go to Beranda); module Jejak karbon. */
export default async function NavigatorCarbonPage() {
  const context = await requireModulePage("karbon", mainWamPath.navigatorCarbon);
  if (!isNavigator(context.viewer)) redirect(mainWamPath.home);
  const list = await loadNavigatorCarbon(context, new Date()).catch(() => null);
  return <NavigatorCarbonScreen initial={list} />;
}
