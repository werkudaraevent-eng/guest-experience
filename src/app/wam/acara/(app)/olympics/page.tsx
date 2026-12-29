import { OlympicsResultsScreen } from "@/components/main-wam/peserta/olympics/OlympicsResultsScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { olympicsForAll } from "@/lib/server/main-wam/nilai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hasil Gelanggang Nusantara · WAM", robots: { index: false } };

/** Hasil WAM Olympics (owner, 29 Dec 2026): the medal table and juara 1, 2 and 3 of each sport, as soon as the panitia save them. */
export default async function OlympicsResultsPage() {
  await requireMainWamPage(mainWamPath.olympicsResults);
  return <KeepScreen><OlympicsResultsScreen initial={await olympicsForAll()} /></KeepScreen>;
}
