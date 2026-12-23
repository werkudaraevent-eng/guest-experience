import { AwardNightControlScreen } from "@/components/main-wam/panitia/AwardNightControlScreen";
import { groupStandings } from "@/lib/server/main-wam/klasemen";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { missionSettings } from "@/lib/server/main-wam/misi/read";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kendali Award Night · WAM", robots: { index: false } };

export default async function AwardNightControlPage() {
  await requireActionPage("kelola", "/wam2026/kelola/game/award-night");
  const misiCfg = await missionSettings().catch(() => null);
  return <AwardNightControlScreen rankingOpen={misiCfg?.leaderboardOpen ?? false} groups={await groupStandings().catch(() => [])} />;
}
