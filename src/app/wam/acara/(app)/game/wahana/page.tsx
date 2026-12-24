import { WahanaScreen } from "@/components/main-wam/game/wahana/WahanaScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { wahanaView } from "@/lib/server/main-wam/wahana";

export const dynamic = "force-dynamic";
export const metadata = { title: "Wahana Jatim Park 1 · WAM", robots: { index: false } };

export default async function WahanaPage() {
  const context = await requireMainWamPage("/wam2026/game/wahana");
  return <WahanaScreen initial={await wahanaView(context)} />;
}
