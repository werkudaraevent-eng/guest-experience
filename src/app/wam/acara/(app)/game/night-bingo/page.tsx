import { BingoScreen } from "@/components/main-wam/game/bingo/BingoScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Night Bingo · WAM", robots: { index: false } };

export default async function BingoPage() {
  await requireMainWamPage("/wam2026/game/night-bingo");
  return <BingoScreen />;
}
