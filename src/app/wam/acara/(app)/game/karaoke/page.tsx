import { KaraokeScreen } from "@/components/main-wam/game/karaoke/KaraokeScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Karaoke Battle · WAM", robots: { index: false } };

export default async function KaraokePage() {
  const { viewer } = await requireMainWamPage("/wam2026/game/karaoke");
  return <KaraokeScreen myGroupName={viewer.group?.name ?? "Paralayang"} isBod={viewer.roles.includes("bod")} />;
}
