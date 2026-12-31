import type { MainWamContext } from "@/lib/server/main-wam/gate";
import { loadPetaForParticipant } from "@/lib/server/main-wam/peta/read";
import { loadVenues } from "@/lib/server/main-wam/tempat";
import { readBatuWeather } from "@/lib/server/main-wam/weather-batu";
import { PetaScreen } from "./PetaScreen";

/**
 * The body of Sekitar hotel for the two routes (/peta from Beranda, /peta/saya from Saya): reads the places (the tables, or the bundled ones until
 * the migration is run) and hands them to the screen. `place` is a place id or "hotel" to open on arrival (Detail sesi's "Lihat di peta").
 */
export async function PetaBody({ context, place }: { context: MainWamContext; place?: string | null }) {
  const [{ center, places }, weather, venues] = await Promise.all([loadPetaForParticipant(), readBatuWeather(!!context.settings.moduleConfig.demo), loadVenues()]);
  // Peta and Kondisi Batu are one row in Saya (owner, 24 Dec 2026): the weather card on top of the map, real numbers.
  return <PetaScreen center={center} places={places} venues={venues} initialPlace={place ?? null} weather={{ temp: weather.currentTemp, condition: weather.condition, low: weather.low, high: weather.high }} />;
}
