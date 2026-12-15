import { moduleOn } from "@/lib/main-wam/modules";
import type { MainWamContext } from "@/lib/server/main-wam/gate";
import { loadPetaForParticipant } from "@/lib/server/main-wam/peta/read";
import { PetaCard } from "./PetaCard";

/**
 * Beranda's card for Peta sekitar hotel (KONTRAK 47): for everyone while the module is on (it is on until the panitia switch it off), nothing otherwise.
 * It reads the places (the tables, or the bundled ones before the migration) only to count them and place the dots of its thumbnail.
 */
export async function BerandaPeta({ context }: { context: MainWamContext }) {
  if (!moduleOn(context.settings.modules, "peta")) return null;
  const { places } = await loadPetaForParticipant();
  return <PetaCard points={places.map(place => place.point)} count={places.length} />;
}
