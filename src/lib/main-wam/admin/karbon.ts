import { CARBON_FACTORS, type CarbonBasis, type CarbonResult } from "@/lib/main-wam/panitia/carbon";
import type { CarbonExtra } from "@/lib/main-wam/panitia/carbon-extra";
import type { CarbonInputs, MwTrip, TripDirection } from "@/lib/main-wam/types";

/*
 * Admin WAM 2026 → Jejak karbon (owner, 23 Dec 2026: its own menu, no longer a card in Moderasi & Acara).
 * Read-only: the event's total as Jejak karbon counts it (panitia/carbon.ts, the same factors), each train
 * and bus leg, and how many participants saved their own answer. Counts only, never a name or an answer.
 */

/** One counted leg: a train per passenger-km, a bus per bus-km (carbonDataFrom's rules). */
export type CarbonAdminTrip = {
  id: string;
  title: string;
  kind: "kereta" | "bus";
  direction: TripDirection;
  /** As written in Admin → Perjalanan; null when not filled in. */
  km: number | null;
  /** Bus only: buses as written (null: not filled in, counted as 1). */
  buses: number | null;
  /** Kereta only: people counted on the leg, and whether from the seats listed or everyone. */
  passengers: number | null;
  passengersFrom: "kursi" | "semua" | null;
  kg: number;
  /** No km: the leg adds nothing until it is filled in. */
  missingKm: boolean;
};

export type CarbonAdminParticipation = {
  /** The event's participants (WAM accounts minus Navigator WAM). */
  total: number;
  /** Of them, how many have a saved answer. */
  filled: number;
  /** Of those, how many a Navigator WAM filled in. */
  byNavigator: number;
  /** "waiting": the storage is not there yet. */
  storage: "ok" | "waiting";
};

export type CarbonAdminData = {
  moduleOn: boolean;
  /** Mode demo: the rundown and trips are the sample ones. */
  demo: boolean;
  total: Pick<CarbonResult, "kg" | "tonnes" | "parts" | "hotelFrom"> | null;
  /** What the panitia added in the app (Monitoring → Jejak karbon), newest first; no names. */
  extras: Pick<CarbonExtra, "id" | "input">[];
  basis: CarbonBasis | null;
  bills: Pick<CarbonInputs, "listrikKwh" | "airM3" | "lpgKg" | "sampahKg">;
  trips: CarbonAdminTrip[];
  /** Kumpul, tiba and other steps: not counted. */
  otherSteps: number;
  participation: CarbonAdminParticipation | null;
  /** Something could not be read; what is shown is what could be. */
  partial: boolean;
};

const positive = (value: number | null | undefined) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);

/** Each train and bus leg with its share, by the same rules as the event's total. */
export function carbonTripRows(trips: readonly Pick<MwTrip, "id" | "title" | "kind" | "direction" | "distanceKm" | "vehicles">[], seats: ReadonlyMap<string, number>, people: number): CarbonAdminTrip[] {
  return trips.flatMap((trip): CarbonAdminTrip[] => {
    if (trip.kind !== "kereta" && trip.kind !== "bus") return [];
    const km = positive(trip.distanceKm);
    const base = { id: trip.id, title: trip.title, kind: trip.kind, direction: trip.direction, km: km || null, missingKm: km === 0 };
    if (trip.kind === "kereta") {
      const listed = seats.get(trip.id) ?? 0;
      const passengers = listed || positive(people);
      return [{ ...base, buses: null, passengers, passengersFrom: listed ? "kursi" : "semua", kg: km * passengers * CARBON_FACTORS.keretaPerPenumpangKm }];
    }
    const buses = positive(trip.vehicles) || null;
    return [{ ...base, buses, passengers: null, passengersFrom: null, kg: km * (buses ?? 1) * CARBON_FACTORS.busPerBusKm }];
  });
}

/** The factors the page shows, read-only (kg CO₂e per unit). */
export const CARBON_ADMIN_FACTORS = [
  { label: "Kereta", unit: "per penumpang-km", value: CARBON_FACTORS.keretaPerPenumpangKm },
  { label: "Bus", unit: "per bus-km", value: CARBON_FACTORS.busPerBusKm },
  { label: "Makan", unit: "per porsi", value: CARBON_FACTORS.makanPerPorsi },
  { label: "Hotel", unit: "per kamar-malam, selama tagihan belum lengkap", value: CARBON_FACTORS.hotelPerKamarMalam },
  { label: "Listrik hotel", unit: "per kWh", value: CARBON_FACTORS.listrikPerKwh },
  { label: "Air hotel", unit: "per m³", value: CARBON_FACTORS.airPerM3 },
  { label: "LPG hotel", unit: "per kg", value: CARBON_FACTORS.lpgPerKg },
  { label: "Sampah", unit: "per kg, tagihan hotel dan catatan panitia", value: CARBON_FACTORS.sampahPerKg },
] as const;
