import { TokohScreen } from "@/components/main-wam/peserta/tokoh/TokohScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { loadTokoh } from "@/lib/server/main-wam/peserta/tokoh";

export const dynamic = "force-dynamic";
/** What is here seldom changes: a tap within five minutes shows it without asking the server (KeepScreen, `freshFor`), unless something changed. */
export const unstable_dynamicStaleTime = 300;
export const metadata = { title: "Kartu tokoh · WAM", robots: { index: false } };

/** Kartu tokoh (owner, 30 and 31 Dec 2026): one's own character card, then everyone's, for every role, opened from Saya. */
export default async function TokohPage() {
  const context = await requireMainWamPage(mainWamPath.characters);
  return <KeepScreen freshFor={unstable_dynamicStaleTime * 1000}><TokohScreen entries={await loadTokoh(context)} /></KeepScreen>;
}
