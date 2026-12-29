/* What the participants' screens need of Gelanggang Nusantara (WAM Olympics until 29 Des 2026), without the schemas of nilai.ts. Pure. */

/** What juara 1, 2 and 3 of a sport (gold, silver, bronze) are worth in the count towards juara umum (never Klasemen points). */
export const MEDALS = [3, 2, 1] as const;

/** The rundown session the sports are played in, by its title: "Gelanggang Nusantara", or its earlier names "WAM Olympics" and "Sport". */
export const isOlympicsSession = (title: string): boolean => /gelanggang|\bolympics?\b|\bsport\b/i.test(title);
