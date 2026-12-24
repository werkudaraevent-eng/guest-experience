import { redirect } from "next/navigation";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";

/** The guides list lives in Panduan dan bantuan now (24 Dec 2026); an old link lands there. A guide's own page stays at /saya/panduan/[slug]. */
export default async function GuidesPage() {
  await requireMainWamPage(mainWamPath.guides);
  redirect(mainWamPath.help);
}
