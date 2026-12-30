import { BingoControlScreen } from "@/components/main-wam/game/bingo/BingoControlScreen";
import { RecapControlLink } from "@/components/main-wam/game/rekap/RecapLinks";
import { PanitiaTvLink } from "@/components/main-wam/layar/PanitiaTvLink";
import { bingoReview } from "@/lib/server/main-wam/bingo";
import { freeQueue } from "@/lib/server/main-wam/foto-bebas";
import { requireActionPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tinjauan BNS DOSE Experience · WAM", robots: { index: false } };

export default async function BingoControlPage() {
  await requireActionPage("lapangan", "/wam2026/kelola/game/bingo");
  const [initial, free] = await Promise.all([bingoReview(), freeQueue("bns").catch(() => null)]);
  return <><PanitiaTvLink game="night-bingo" /><RecapControlLink game="night-bingo" /><BingoControlScreen initial={initial} free={free} /></>;
}
