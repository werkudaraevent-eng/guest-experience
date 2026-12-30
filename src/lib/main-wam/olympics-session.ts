/* What the participants' screens need of Gelanggang Nusantara, without the schemas of nilai.ts. Pure. */

/** The morning of three sports, as the owner named it (29 Dec 2026: "Werkudara Got Talent: Gelanggang Nusantara"); first called WAM Olympics, as the code and its addresses still do. */
export const EVENT_NAME = "Gelanggang Nusantara";

/** What juara 1, 2 and 3 of a sport (gold, silver, bronze) are worth in the count towards juara umum (never Klasemen points). */
export const MEDALS = [3, 2, 1] as const;

/** The rundown session the sports are played in, by its title: this name, or the ones it had before. */
export const isOlympicsSession = (title: string): boolean => /\bgelanggang\b|\bolympics?\b|\bsport\b/i.test(title);
