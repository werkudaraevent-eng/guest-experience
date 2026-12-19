import { BingoControlScreen } from "@/components/main-wam/game/bingo/BingoControlScreen";
import { requireActionPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tinjauan Night Bingo · WAM", robots: { index: false } };

export default async function BingoControlPage() {
  await requireActionPage("kelola", "/wam2026/kelola/game/bingo");
  return <BingoControlScreen />;
}
