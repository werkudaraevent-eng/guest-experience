import { z } from "zod";
import { CARBON_FACTORS } from "./carbon";

/*
 * Tambahan Jejak karbon (owner, 29 Dec 2026: "Panitia mengisi untuk semua"): what the rundown, the trips and the
 * hotel do not know. Panitia write down extra meals, extra trips and waste during the event; every entry counts for
 * the whole event and is shared evenly between the participants. Same factors as everything else (CARBON_FACTORS).
 * Pure; kept by src/lib/server/main-wam/panitia/carbon-extra.ts.
 */

export const EXTRA_KINDS = ["makan", "perjalanan", "sampah"] as const;
export type CarbonExtraKind = (typeof EXTRA_KINDS)[number];
export const EXTRA_VEHICLES = ["mobil", "bus", "motor"] as const;
export type CarbonExtraVehicle = (typeof EXTRA_VEHICLES)[number];

/** The most one entry may hold: far above a real one, so a slipped finger (an extra 000) is caught. */
export const EXTRA_LIMIT = { portions: 5_000, km: 2_000, vehicles: 50, wasteKg: 10_000, note: 60 } as const;

const note = z.string().trim().max(EXTRA_LIMIT.note, "Keterangan paling panjang 60 karakter.");

export const carbonExtraSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("makan"), note, portions: z.number().int().min(1, "Isi jumlah porsi 1 sampai 5.000.").max(EXTRA_LIMIT.portions, "Isi jumlah porsi 1 sampai 5.000.") }).strict(),
  z.object({
    kind: z.literal("perjalanan"), note, vehicle: z.enum(EXTRA_VEHICLES),
    km: z.number().positive("Isi jarak sampai 2.000 km.").max(EXTRA_LIMIT.km, "Isi jarak sampai 2.000 km."),
    vehicles: z.number().int().min(1, "Isi jumlah kendaraan 1 sampai 50.").max(EXTRA_LIMIT.vehicles, "Isi jumlah kendaraan 1 sampai 50."),
    roundTrip: z.boolean(),
  }).strict(),
  z.object({ kind: z.literal("sampah"), note, kg: z.number().positive("Isi berat sampah sampai 10.000 kg.").max(EXTRA_LIMIT.wasteKg, "Isi berat sampah sampai 10.000 kg.") }).strict(),
], { message: "Pilih makan, perjalanan, atau sampah." });

export type CarbonExtraInput = z.infer<typeof carbonExtraSchema>;
/** An entry as kept: its id, who wrote it last (their employee id) and when. */
export type CarbonExtra = { id: string; input: CarbonExtraInput; by: string; at: string };
/** An entry as the panitia's screen shows it: the writer's call name, never their id. */
export type CarbonExtraRow = { id: string; input: CarbonExtraInput; byName: string; at: string };

/** The panitia's list. "waiting": the table that keeps it is not there; "error": it could not be read. */
export type CarbonExtraBoard = { rows: CarbonExtraRow[]; people: number; storage: "ok" | "waiting" | "error" };

const PER_KM: Record<CarbonExtraVehicle, number> = { mobil: CARBON_FACTORS.mobilPerKm, bus: CARBON_FACTORS.busPerBusKm, motor: CARBON_FACTORS.motorPerKm };

/** One entry in kg CO₂e. */
export function extraKg(input: CarbonExtraInput): number {
  switch (input.kind) {
    case "makan": return input.portions * CARBON_FACTORS.makanPerPorsi;
    case "perjalanan": return input.km * (input.roundTrip ? 2 : 1) * input.vehicles * PER_KM[input.vehicle];
    case "sampah": return input.kg * CARBON_FACTORS.sampahPerKg;
  }
}

/** All entries together: kg CO₂e per kind, and what the page says about them. */
export type CarbonExtraTotals = { kg: Record<CarbonExtraKind, number>; portions: number; trips: number; wasteKg: number };
export const NO_EXTRAS: CarbonExtraTotals = { kg: { makan: 0, perjalanan: 0, sampah: 0 }, portions: 0, trips: 0, wasteKg: 0 };

export function extraTotals(inputs: readonly CarbonExtraInput[]): CarbonExtraTotals {
  const total: CarbonExtraTotals = { ...NO_EXTRAS, kg: { ...NO_EXTRAS.kg } };
  for (const input of inputs) {
    total.kg[input.kind] += extraKg(input);
    if (input.kind === "makan") total.portions += input.portions;
    else if (input.kind === "perjalanan") total.trips += 1;
    else total.wasteKg += input.kg;
  }
  return total;
}
