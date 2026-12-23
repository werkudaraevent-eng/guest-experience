import { WrappedScreen } from "@/components/main-wam/peserta/wrapped/WrappedScreen";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { loadWrapped } from "@/lib/server/main-wam/wrapped";
import { markSpecialOpened } from "@/lib/server/main-wam/kiriman";
import { mainWamPath } from "@/lib/routes";

export const dynamic = "force-dynamic";
export const metadata = { title: "WAM Wrapped · WAM", robots: { index: false } };

/** WAM 2026 Wrapped v2: the person's own numbers from what is saved (a Navigator WAM is sent to Beranda by the gate). */
export default async function WrappedPage() {
  const context = await requireMainWamPage(mainWamPath.wrapped);
  // Opening Wrapped takes its Beranda card away (Kiriman spesial).
  const [data] = await Promise.all([loadWrapped(context), markSpecialOpened("wrapped", context.viewer.id).catch(() => undefined)]);
  return <WrappedScreen data={data} closeHref={mainWamPath.home} />;
}
