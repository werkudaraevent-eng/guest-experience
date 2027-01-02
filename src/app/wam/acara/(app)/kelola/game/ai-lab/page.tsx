import { AiLabControlScreen } from "@/components/main-wam/panitia/ai-lab/AiLabControlScreen";
import { mainWamPath } from "@/lib/routes";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { labControl } from "@/lib/server/main-wam/panitia/ai-lab";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kendali AI Lab · WAM", robots: { index: false } };

export default async function AiLabControlPage() {
  await requireActionPage("lapangan", mainWamPath.gameControl("ai-lab"));
  return <AiLabControlScreen initial={await labControl(new Date())} />;
}
