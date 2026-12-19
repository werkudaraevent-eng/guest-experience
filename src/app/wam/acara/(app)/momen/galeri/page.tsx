import { redirect } from "next/navigation";
import { mainWamPath } from "@/lib/routes";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Momen · WAM", robots: { index: false } };

/** Mode Galeri dihapus (keputusan 9ac): arahkan ke Momen Timeline. */
export default async function GaleriPage() {
  await requireMainWamPage(mainWamPath.gallery());
  redirect(mainWamPath.moments());
}
