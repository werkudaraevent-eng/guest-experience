import { VoteControlScreen } from "@/components/main-wam/game/vote/VoteControlScreen";
import { PanitiaTvLink } from "@/components/main-wam/layar/PanitiaTvLink";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { voteBoard } from "@/lib/server/main-wam/vote";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kendali Vote · WAM", robots: { index: false } };

export default async function VoteControlPage({ searchParams }: { searchParams: Promise<{ vote?: string | string[] }> }) {
  await requireActionPage("lapangan", "/wam2026/kelola/game/vote");
  const [initial, { vote }] = await Promise.all([voteBoard(new Date()), searchParams]);
  return <><PanitiaTvLink game="vote" /><VoteControlScreen initial={initial} first={typeof vote === "string" ? vote : null} /></>;
}
