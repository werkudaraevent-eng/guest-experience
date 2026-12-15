import { PetaBody } from "@/components/main-wam/peta/PetaBody";
import { mainWamPath } from "@/lib/routes";
import { requireModulePage } from "@/lib/server/main-wam/gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sekitar hotel · WAM", robots: { index: false } };

/** Sekitar hotel opened from Saya (its back goes to Saya). Module Peta sekitar hotel, the gate first. */
export default async function MapFromMePage() {
  return <PetaBody context={await requireModulePage("peta", mainWamPath.map({ from: "saya" }))} />;
}
