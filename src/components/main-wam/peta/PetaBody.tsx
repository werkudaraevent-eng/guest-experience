import type { MainWamContext } from "@/lib/server/main-wam/gate";
import { loadPetaForParticipant } from "@/lib/server/main-wam/peta/read";
import { PetaScreen } from "./PetaScreen";

/**
 * The body of Sekitar hotel for the two routes (/peta from Beranda, /peta/saya from Saya): reads the places (the tables, or the bundled ones until
 * the migration is run) and hands them to the screen. `place` is a place id or "hotel" to open on arrival (Detail sesi's "Lihat di peta").
 */
export async function PetaBody({ place }: { context: MainWamContext; place?: string | null }) {
  const { center, places } = await loadPetaForParticipant();
  return <PetaScreen center={center} places={places} initialPlace={place ?? null} />;
}
