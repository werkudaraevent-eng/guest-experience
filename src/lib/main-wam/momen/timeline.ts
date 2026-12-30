import type { FeedPhoto } from "./types";

/** What the Timeline holds: the posts, newest first, and the cursor of the older ones (null: none). */
export type TimelinePage = { items: FeedPhoto[]; next: string | null };

/**
 * The server's first page, over a list that may already be longer ("Muat lagi"). Within the first page the server is right
 * (new posts on top, deleted ones gone); the older posts already loaded stay under it, with their own cursor. When the two
 * share no post there may be others in between, so the first page stands alone.
 */
export function withFirstPage(old: TimelinePage, first: TimelinePage): TimelinePage {
  const last = first.items[first.items.length - 1];
  if (!last || first.next === null) return first;
  const ids = new Set(first.items.map(item => item.id));
  if (!old.items.some(item => ids.has(item.id))) return first;
  const end = Date.parse(last.takenAt);
  const older = old.items.filter(item => !ids.has(item.id) && Date.parse(item.takenAt) < end);
  return older.length ? { items: [...first.items, ...older], next: old.next } : first;
}
