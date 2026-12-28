import { BingoControlScreen } from "@/components/main-wam/game/bingo/BingoControlScreen";
import { PanitiaTvLink } from "@/components/main-wam/layar/PanitiaTvLink";
import { bingoReview } from "@/lib/server/main-wam/bingo";
import { requireActionPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tinjauan BNS DOSE Experience · WAM", robots: { index: false } };

export default async function BingoControlPage() {
  await requireActionPage("lapangan", "/wam2026/kelola/game/bingo");
  return <><PanitiaTvLink game="night-bingo" /><BingoControlScreen initial={await bingoReview()} /></>;
}
