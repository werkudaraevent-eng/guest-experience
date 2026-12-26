import { TeamGallery } from "@/components/main-wam/panitia/TeamGallery";
import { mainWamPath } from "@/lib/routes";
import { teamGallery } from "@/lib/server/main-wam/fotografer/team";
import { requireActionPage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Unggah ke Galeri · WAM", robots: { index: false } };

/** Lapangan → Unggah ke Galeri: many photos at once into the participants' Galeri. Navigator WAM and Panitia WAM. */
export default async function UnggahGaleriPage() {
  const { viewer } = await requireActionPage("lapangan", mainWamPath.teamGallery);
  return <TeamGallery {...(await teamGallery(viewer))} />;
}
