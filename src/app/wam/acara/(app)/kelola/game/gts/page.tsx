import { GtsControlScreen } from "@/components/main-wam/game/gts/GtsControlScreen";
import { requireActionPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kendali Guess the Spot · WAM", robots: { index: false } };

export default async function GtsControlPage() {
  await requireActionPage("kelola", "/wam2026/kelola/game/gts");
  return <GtsControlScreen />;
}
