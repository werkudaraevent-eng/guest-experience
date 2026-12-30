import { RecapControlLink } from "@/components/main-wam/game/rekap/RecapLinks";
import { OlympicsScreen } from "@/components/main-wam/panitia/nilai/OlympicsScreen";
import { fieldViewOf } from "@/lib/main-wam/access";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { olympicsBoard } from "@/lib/server/main-wam/nilai";

export const dynamic = "force-dynamic";
export const metadata = { title: "WAM Olympics · WAM", robots: { index: false } };

/** WAM Olympics: the juara of each sport, by the interns at the courts too; its points and sports only by who manages. */
export default async function OlympicsPage() {
  const { viewer } = await requireActionPage("lapangan", mainWamPath.gameControl("olympics"));
  return <><RecapControlLink game="olympics" /><OlympicsScreen initial={await olympicsBoard()} manages={fieldViewOf(viewer) === "monitoring"} /></>;
}
