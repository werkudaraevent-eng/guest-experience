import { BingoScreen } from "@/components/main-wam/game/bingo/BingoScreen";
import { bingoBoard } from "@/lib/server/main-wam/bingo";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Night Bingo · WAM", robots: { index: false } };

export default async function BingoPage() {
  const context = await requireMainWamPage("/wam2026/game/night-bingo");
  return <BingoScreen initial={await bingoBoard(context)} />;
}
