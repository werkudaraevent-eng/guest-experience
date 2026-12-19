import { KlasemenScreen } from "@/components/main-wam/peserta/klasemen/KlasemenScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { missionSettings } from "@/lib/server/main-wam/misi/read";

export const dynamic = "force-dynamic";
export const metadata = { title: "Klasemen WAM · WAM", robots: { index: false } };

export default async function KlasemenPage() {
  const { viewer } = await requireMainWamPage("/wam2026/klasemen");
  const canPeek = viewer.roles.includes("bod") || viewer.roles.includes("panitia");
  const misiCfg = await missionSettings().catch(() => null);
  return <KlasemenScreen canPeek={canPeek} revealed={misiCfg?.leaderboardOpen ?? false} />;
}
