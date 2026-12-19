import { WahanaScreen } from "@/components/main-wam/game/wahana/WahanaScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Wahana Jatim Park 1 · WAM", robots: { index: false } };

export default async function WahanaPage() {
  await requireMainWamPage("/wam2026/game/wahana");
  return <WahanaScreen />;
}
