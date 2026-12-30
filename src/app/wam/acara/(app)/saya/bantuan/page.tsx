import { HelpScreen } from "@/components/main-wam/peserta/saya/HelpScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { isNavigator } from "@/lib/main-wam/navigator";
import { tanyaRoleOf } from "@/lib/main-wam/tanya";
import { mainWamPath } from "@/lib/routes";
import { tanyaWamReady } from "@/lib/server/ai/tugas/tanya-wam-ready";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { loadGuides, loadMe } from "@/lib/server/main-wam/peserta/saya";

export const dynamic = "force-dynamic";
/** What is here seldom changes: a tap within five minutes shows it without asking the server (KeepScreen, `freshFor`), unless something changed. */
export const unstable_dynamicStaleTime = 300;
export const metadata = { title: "Panduan dan bantuan · WAM", robots: { index: false } };

/** Panduan dan bantuan: every guide, the common questions and the panitia contact, in one page (24 Dec 2026). Owner A (peserta); the gate first. */
export default async function HelpPage() {
  const context = await requireMainWamPage(mainWamPath.help);
  const [{ help }, guides, tanya] = await Promise.all([loadMe(context), loadGuides().catch(() => ({ migrated: true, guides: [] })), tanyaWamReady()]);
  return <KeepScreen freshFor={unstable_dynamicStaleTime * 1000}><HelpScreen help={help} karbon={context.settings.modules.karbon} guides={guides.guides} tanya={tanya ? tanyaRoleOf(context.viewer) : null} who={context.viewer.name} navigator={isNavigator(context.viewer)} /></KeepScreen>;
}
