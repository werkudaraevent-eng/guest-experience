import { WahanaScreen } from "@/components/main-wam/game/wahana/WahanaScreen";
import { ParticipantLiveLink } from "@/components/main-wam/layar/LiveLink";
import { freeView } from "@/lib/server/main-wam/foto-bebas";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";
import { wahanaView } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";
export const metadata = { title: "Jatim Park Time Bank Race · WAM", robots: { index: false } };

export default async function WahanaPage() {
  const context = await requireMainWamPage("/wam2026/game/wahana");
  const [live, view, free] = await Promise.all([liveGames(), wahanaView(context), freeView(context, "jtp1")]);
  return <>
    <ParticipantLiveLink game="wahana" initial={live.includes("wahana")} />
    <WahanaScreen initial={view} free={free} />
  </>;
}
