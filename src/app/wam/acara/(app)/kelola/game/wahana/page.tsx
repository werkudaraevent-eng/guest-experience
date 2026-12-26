import { WahanaControlScreen } from "@/components/main-wam/game/wahana/WahanaControlScreen";
import { PanitiaTvLink } from "@/components/main-wam/layar/PanitiaTvLink";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { wahanaControlView } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kendali Wahana · WAM", robots: { index: false } };

export default async function WahanaControlPage() {
  await requireActionPage("lapangan", "/wam2026/kelola/game/wahana");
  return <><PanitiaTvLink game="wahana" /><WahanaControlScreen initial={await wahanaControlView()} /></>;
}
