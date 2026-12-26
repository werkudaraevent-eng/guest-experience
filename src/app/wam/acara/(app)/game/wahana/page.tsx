import { WahanaScreen } from "@/components/main-wam/game/wahana/WahanaScreen";
import { ParticipantLiveLink } from "@/components/main-wam/layar/LiveLink";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";
import { wahanaView } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";
export const metadata = { title: "Wahana Jatim Park 1 · WAM", robots: { index: false } };

export default async function WahanaPage() {
  const context = await requireMainWamPage("/wam2026/game/wahana");
  return <>
    <ParticipantLiveLink game="wahana" initial={(await liveGames()).includes("wahana")} />
    <WahanaScreen initial={await wahanaView(context)} />
  </>;
}
