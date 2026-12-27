import { GtsScreen } from "@/components/main-wam/game/gts/GtsScreen";
import { ParticipantLiveLink } from "@/components/main-wam/layar/LiveLink";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";
import { loadGts } from "@/lib/server/main-wam/gts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Guess the Spot · WAM", robots: { index: false } };

export default async function GtsPage() {
  const context = await requireMainWamPage("/wam2026/game/guess-the-spot");
  return <>
    <ParticipantLiveLink game="guess-the-spot" initial={(await liveGames()).includes("guess-the-spot")} />
    <GtsScreen initial={await loadGts(context)} />
  </>;
}
