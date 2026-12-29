import { notFound } from "next/navigation";
import { PasarScreen } from "@/components/main-wam/peserta/pasar/PasarScreen";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { pasarAccess, pasarSheet } from "@/lib/server/main-wam/pasar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Panduan dan worksheet · WAM", robots: { index: false } };

/** The Pasar Loop + AI Lab (owner, 29 Dec 2026): what to look into about the product found at the market, and the kelompok's worksheet. */
export default async function PasarPage() {
  const context = await requireMainWamPage(mainWamPath.pasar);
  const access = await pasarAccess(context);
  if (!access) notFound();
  return <KeepScreen><PasarScreen initial={await pasarSheet(context)} hidden={access.hidden} /></KeepScreen>;
}
