import { GtsControlScreen } from "@/components/main-wam/game/gts/GtsControlScreen";
import { RecapControlLink } from "@/components/main-wam/game/rekap/RecapLinks";
import { PanitiaTvLink } from "@/components/main-wam/layar/PanitiaTvLink";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { loadGtsControl } from "@/lib/server/main-wam/gts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kendali Games on Board · WAM", robots: { index: false } };

export default async function GtsControlPage() {
  await requireActionPage("lapangan", "/wam2026/kelola/game/gts");
  return <><PanitiaTvLink game="guess-the-spot" /><RecapControlLink game="guess-the-spot" /><GtsControlScreen initial={await loadGtsControl()} /></>;
}
