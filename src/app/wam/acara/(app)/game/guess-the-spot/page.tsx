import { GtsScreen } from "@/components/main-wam/game/gts/GtsScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Guess the Spot · WAM", robots: { index: false } };

export default async function GtsPage() {
  await requireMainWamPage("/wam2026/game/guess-the-spot");
  return <GtsScreen />;
}
