/*
 * Berbagi kamar (pemilik, 30 Des 2026: "teman sekamar harusnya yang lebih dalam dari list menu tokoh nya teman atau lebih dari
 * yang moxy kasi tahu"). What only a ROOMMATE sees, beside what every colleague may know (./teman.ts): bed and wake time, sleep
 * habits, AC and smoking. The owner approved this list ("Buka langsung") knowing these answers were given under the label
 * "HR, manajemen, dan admin WAM"; health, allergies and anything sensitive stay out ("alergi dan kesehatan atau yang sensitf
 * tidak usah"). Moxy and Tokoh teman never read it. Adding a key is the owner's decision. Pure.
 */

/** Question keys of the kuesioner, in the order they are shown. */
export const ROOMMATE_ONLY_KEYS = ["7", "8", "9", "10", "11"] as const;
export type RoommateOnlyKey = (typeof ROOMMATE_ONLY_KEYS)[number];
export type RoommateHabit = { key: RoommateOnlyKey; lines: string[] };

/** Choices a roommate is not told: one can point to a health condition, the other is a wish not to answer. */
const WITHHELD = new Set(["Sering ke kamar mandi malam", "Tidak ingin menjawab"]);

/** The habits a roommate's sheet shows, rebuilt field by field: a withheld choice leaves no trace, so a row left empty is dropped. */
export function roommateHabits(answers: readonly { key: string; lines: readonly string[] }[]): RoommateHabit[] {
  return ROOMMATE_ONLY_KEYS.flatMap(key => {
    const lines = (answers.find(answer => answer.key === key)?.lines ?? []).filter(line => !WITHHELD.has(line));
    return lines.length ? [{ key, lines }] : [];
  });
}
