import { WahanaControlScreen } from "@/components/main-wam/game/wahana/WahanaControlScreen";
import { RecapControlLink } from "@/components/main-wam/game/rekap/RecapLinks";
import { PanitiaTvLink } from "@/components/main-wam/layar/PanitiaTvLink";
import { freeQueue } from "@/lib/server/main-wam/foto-bebas";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { wahanaControlView } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kendali Wahana · WAM", robots: { index: false } };

export default async function WahanaControlPage() {
  await requireActionPage("lapangan", "/wam2026/kelola/game/wahana");
  const [initial, free] = await Promise.all([wahanaControlView(), freeQueue("jtp1").catch(() => null)]);
  return <><PanitiaTvLink game="wahana" /><RecapControlLink game="wahana" /><WahanaControlScreen initial={initial} free={free} /></>;
}
