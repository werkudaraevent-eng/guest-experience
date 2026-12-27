import { TeamGallery } from "@/components/main-wam/panitia/TeamGallery";
import { KeepScreen } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { teamGallery } from "@/lib/server/main-wam/fotografer/team";
import { requireActionPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Unggah ke Galeri · WAM", robots: { index: false } };

/** Unggah ke Galeri: many photos at once into the participants' Galeri. A tab for a Navigator WAM, a tile in Monitoring for Panitia WAM. */
export default async function UnggahGaleriPage() {
  const { viewer } = await requireActionPage("lapangan", mainWamPath.teamGallery);
  return <KeepScreen><TeamGallery {...(await teamGallery(viewer))} /></KeepScreen>;
}
