import { PetaBody } from "@/components/main-wam/peta/PetaBody";
import { mainWamPath } from "@/lib/routes";
import { requireModulePage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sekitar hotel · WAM", robots: { index: false } };

/** Sekitar hotel (KONTRAK 47), opened from Beranda or from Detail sesi (?tempat=). Module Peta sekitar hotel, the gate first. */
export default async function MapFromHomePage({ searchParams }: { searchParams: Promise<{ tempat?: string | string[] }> }) {
  const { tempat } = await searchParams;
  const place = Array.isArray(tempat) ? tempat[0] : tempat;
  return <PetaBody context={await requireModulePage("peta", mainWamPath.map())} place={place} />;
}
