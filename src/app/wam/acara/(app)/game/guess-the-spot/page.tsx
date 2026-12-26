import { GtsScreen } from "@/components/main-wam/game/gts/GtsScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { loadGts } from "@/lib/server/main-wam/gts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Game di kereta · WAM", robots: { index: false } };

export default async function GtsPage() {
  const context = await requireMainWamPage("/wam2026/game/guess-the-spot");
  return <GtsScreen initial={await loadGts(context)} />;
}
