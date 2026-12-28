import { MealsPage } from "@/components/main-wam/makan/MealsScreen";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { mealsForMe } from "@/lib/server/main-wam/makan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vote menu makan · WAM", robots: { index: false } };

/** Vote menu makan: what to eat at the three meals, one day at a time. The gate first. */
export default async function MakanPage() {
  const context = await requireMainWamPage(mainWamPath.meals);
  return <MealsPage meals={await mealsForMe(context, new Date())} />;
}
