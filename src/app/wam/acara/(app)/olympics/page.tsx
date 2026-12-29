import { OlympicsResultsScreen } from "@/components/main-wam/peserta/olympics/OlympicsResultsScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { EVENT_NAME } from "@/lib/main-wam/olympics-session";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { olympicsForAll } from "@/lib/server/main-wam/nilai";

export const dynamic = "force-dynamic";
export const metadata = { title: `${EVENT_NAME} · WAM`, robots: { index: false } };

/** Gelanggang Nusantara for everyone (owner, 29 Dec 2026): the scores and standings as they are played, the medal table and juara 1, 2 and 3 of each sport. */
export default async function OlympicsResultsPage() {
  await requireMainWamPage(mainWamPath.olympicsResults);
  return <KeepScreen><OlympicsResultsScreen initial={await olympicsForAll()} /></KeepScreen>;
}
