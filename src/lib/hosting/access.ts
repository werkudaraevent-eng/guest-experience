/*
 * Hosting (8 Dec 2026): who sees the Admin part. Nobody is added by hand: the person's job in
 * Journey's employee list (position and department) decides, so whoever is HR or General Affair
 * gets the Admin menu as soon as they sign in, and loses it when their job changes.
 */

/** HR, HRD, HRGA, human resources/capital, people and culture, general affair(s), GA: as whole words, so "Graphic" or "Garage" never count. */
const MANAGER_JOB = /(^|[^a-z0-9])(hr|hrd|hrga|ga|human\s+(resources?|capital)|people\s*(&|and)\s*culture|general\s+affairs?)([^a-z0-9]|$)/i;

export function isHostingManager(person: { position?: string | null; department?: string | null }): boolean {
  return [person.position, person.department].some(text => MANAGER_JOB.test(text ?? ""));
}
