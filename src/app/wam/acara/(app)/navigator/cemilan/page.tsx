import { redirect } from "next/navigation";
import { SnacksScreen } from "@/components/main-wam/navigator/SnacksScreen";
import { isNavigator } from "@/lib/main-wam/navigator";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { loadSnacks } from "@/lib/server/main-wam/navigator/snacks";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cemilan peserta · WAM", robots: { index: false } };

/**
 * Cemilan peserta (Navigator WAM, prototipe layar 5): the participants' favourite snacks, a recap and per person,
 * from questionnaire answers 21b and 21c only. For a Navigator, and for panitia and admin; anyone else goes to
 * Beranda. The gate first, then the data.
 */
export default async function NavigatorSnacksPage() {
  const { viewer } = await requireMainWamPage(mainWamPath.navigatorSnacks);
  if (!isNavigator(viewer) && !viewer.roles.some(role => role === "panitia" || role === "admin")) redirect(mainWamPath.home);
  return <SnacksScreen view={await loadSnacks()} />;
}
