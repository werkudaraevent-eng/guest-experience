/*
 * When this phone last saved something (a photo, a vote, a tick). A screen shown again without asking the server
 * (KeepScreen, `unstable_dynamicStaleTime` on its page) asks after all when its copy is older than that, so what the person
 * just did is never missing from it. Every request of Main WAM's screens calls noteChange as a save leaves (a screen opened
 * meanwhile asks) and once it is answered (one drawn meanwhile asks again); changes.test.ts keeps a new one from forgetting it.
 */

let last = 0;

/** A request leaves or was answered: `method` left out or GET changes nothing. */
export function noteChange(method?: string): void {
  if (method && method.toUpperCase() !== "GET") last = Date.now();
}

/** Something was saved from this phone at or after `at`. */
export const changedSince = (at: number): boolean => last >= at && last > 0;
