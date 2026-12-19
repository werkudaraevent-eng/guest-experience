import { VoteScreen } from "@/components/main-wam/game/vote/VoteScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vote · WAM", robots: { index: false } };

export default async function VotePage() {
  const { viewer } = await requireMainWamPage("/wam2026/game/vote");
  return <VoteScreen isBod={viewer.roles.includes("bod")} />;
}
