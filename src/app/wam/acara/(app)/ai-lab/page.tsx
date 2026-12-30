import { notFound } from "next/navigation";
import { AiLabScreen } from "@/components/main-wam/peserta/ai-lab/AiLabScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { labView } from "@/lib/server/main-wam/ai-lab";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { pasarAccess } from "@/lib/server/main-wam/pasar";

export const dynamic = "force-dynamic";
export const metadata = { title: "AI Lab · WAM", robots: { index: false } };

/** AI Lab (owner, 30 Dec 2026): what to prepare, and the files of the kelompok. Closed with the spill, as The Pasar Loop. */
export default async function AiLabPage() {
  const context = await requireMainWamPage(mainWamPath.aiLab);
  const access = await pasarAccess(context);
  if (!access) notFound();
  return <KeepScreen><AiLabScreen initial={await labView(context, new Date())} hidden={access.hidden} /></KeepScreen>;
}
