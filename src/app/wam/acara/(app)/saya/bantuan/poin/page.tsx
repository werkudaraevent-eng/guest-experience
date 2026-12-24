import { PointGuideScreen } from "@/components/main-wam/peserta/saya/PointGuideScreen";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { readPointRules } from "@/lib/server/main-wam/poin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cara poin dihitung · WAM", robots: { index: false } };

/** Cara poin dihitung (Bantuan): the explanation of points, with the numbers Admin set. The gate first. */
export default async function PointGuidePage() {
  await requireMainWamPage(mainWamPath.pointGuide);
  const { rules } = await readPointRules();
  return <PointGuideScreen rules={rules} />;
}
