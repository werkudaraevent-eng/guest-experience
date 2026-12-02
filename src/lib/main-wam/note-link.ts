/*
 * Where a note's tap goes, as the database keeps it (mw_notes.link). Migration 202611200001 made the
 * database accept only links that start with /wam/acara, the address before 21 Nov 2026; the app's
 * address is /wam2026 now (mainWamPath) and next.config.ts sends /wam/acara on to it for good. So a
 * link is WRITTEN in the form the old check accepts and READ back as /wam2026, whichever form the row
 * holds (old rows, or after migration 202612060002 relaxed the check to accept both). Pure.
 */

const APP = "/wam2026";
const STORED = "/wam/acara";

/** `base` itself, or `base` followed by a path, query or hash (never "/wam2026x"). */
const under = (link: string, base: string) => link === base || (link.startsWith(base) && "/?#".includes(link[base.length]));

/** The form the database check accepts: /wam2026/agenda/x → /wam/acara/agenda/x. Anything else is kept as it is. */
export const linkToStore = (link: string): string => (under(link, APP) ? STORED + link.slice(APP.length) : link);

/** The form the app uses: /wam/acara/agenda/x → /wam2026/agenda/x (already /wam2026, or no link, unchanged). */
export const linkFromStore = (link: string): string => (under(link, STORED) ? APP + link.slice(STORED.length) : link);
