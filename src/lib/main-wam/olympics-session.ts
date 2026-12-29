/* Its own file, so Agenda does not carry the schemas of nilai.ts. Pure. */

/** The rundown session the sports are played in, by its title: "WAM Olympics", or the "Sport" of the latest rundown. */
export const isOlympicsSession = (title: string): boolean => /\bolympics?\b|\bsport\b/i.test(title);
