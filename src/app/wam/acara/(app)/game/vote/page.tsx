import { VoteScreen } from "@/components/main-wam/game/vote/VoteScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { voteForMe } from "@/lib/server/main-wam/vote";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vote · WAM", robots: { index: false } };

export default async function VotePage() {
  const context = await requireMainWamPage("/wam2026/game/vote");
  const initial = await voteForMe(context, new Date());
  return <VoteScreen isBod={context.viewer.roles.includes("bod")} initial={initial} />;
}
