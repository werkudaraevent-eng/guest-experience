import { PointGuideScreen } from "@/components/main-wam/peserta/saya/PointGuideScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { readPointRules } from "@/lib/server/main-wam/poin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Panduan misi · WAM", robots: { index: false } };

/** Panduan misi, reached from Misi (owner, 25 Dec 2026): how to do a mission and how points count, with the numbers Admin set. Module Misi; the gate first. */
export default async function PointGuidePage() {
  await requireActionPage("misi", mainWamPath.pointGuide);
  const { rules, fair } = await readPointRules();
  return <KeepScreen><PointGuideScreen rules={rules} fair={fair} /></KeepScreen>;
}
