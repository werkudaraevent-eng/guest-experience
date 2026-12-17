import { z } from "zod";
import { SHIRT_CHART } from "@/lib/shirt-size";

/*
 * Ukuran kaos in Pra WAM (17 Des 2026): each person picks a size on Beranda, it is kept in
 * pw_shirt_sizes (migration 202612170001), and Admin WAM → Ukuran kaos counts them for the order.
 * The chart and the drawing are src/lib/shirt-size.ts.
 */

const sizes = SHIRT_CHART.map(row => row.size) as [string, ...string[]];
export const shirtSaveSchema = z.object({ size: z.enum(sizes, { message: "Pilih salah satu ukuran dari bagan." }) }).strict();
export type ShirtSave = z.infer<typeof shirtSaveSchema>;

export type ShirtPerson = { id: string; name: string; department: string; size: string | null };
export type ShirtTally = { size: string; count: number };
export type ShirtOverview = {
  /** False before migration 202612170001: nobody can choose yet and the list is empty. */
  migrated: boolean;
  people: ShirtPerson[];
  /** Every size of the chart in order, with how many chose it (zero included, so the order sheet has every row). */
  tally: ShirtTally[];
  total: number;
  chosen: number;
};

/** The overview from the people and what they chose: chosen first by size order, then by name; those who have not chosen last. */
export function buildShirtOverview(people: readonly ShirtPerson[], migrated: boolean): ShirtOverview {
  const order = new Map(SHIRT_CHART.map((row, index) => [row.size, index] as const));
  const sorted = [...people].sort((a, b) => {
    const left = a.size === null ? Infinity : order.get(a.size) ?? Infinity;
    const right = b.size === null ? Infinity : order.get(b.size) ?? Infinity;
    return left - right || a.name.localeCompare(b.name, "id");
  });
  const tally = SHIRT_CHART.map(row => ({ size: row.size, count: sorted.filter(person => person.size === row.size).length }));
  return { migrated, people: sorted, tally, total: sorted.length, chosen: tally.reduce((sum, row) => sum + row.count, 0) };
}
