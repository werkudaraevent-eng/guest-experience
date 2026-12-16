import "server-only";

/*
 * Shared PostgREST helpers:
 * - Supabase PostgREST caps any single response at db-max-rows (1,000), silently truncating larger
 *   `.limit(...)` queries. `readAllPages` loops `.range(from, to)` deterministically.
 * - Large `.in(...)` lists can exceed GET URL limits (~8-16 KB); `inChunks` batches IDs cleanly.
 * - `isSchemaMissingError` detects unapplied migrations without swallowing real constraint errors
 *   (23505, 23514, 23503, 23P01, 42501) whose messages happen to contain table/constraint names.
 */

export const PAGE_SIZE = 1000;
export const IN_CHUNK_SIZE = 150;

export type PostgrestErrorLike = { code?: string; message?: string };

const MISSING_CODES = new Set(["42P01", "PGRST205", "42703", "PGRST204", "42883", "PGRST202"]);
const MISSING_TEXT = /does not exist|could not find|schema cache/i;

export function isSchemaMissingError(error: PostgrestErrorLike | null | undefined, pattern?: RegExp): boolean {
  if (!error) return false;
  if (error.code) return MISSING_CODES.has(error.code);
  const message = error.message ?? "";
  return MISSING_TEXT.test(message) && (!pattern || pattern.test(message));
}

export function withRange<Q>(query: Q, from: number, to: number): Q {
  const ranged = query as { range?: (a: number, b: number) => Q; limit?: (n: number) => Q };
  if (typeof ranged.range === "function") return ranged.range(from, to);
  if (from === 0 && typeof ranged.limit === "function") return ranged.limit(to - from + 1);
  return query;
}

export async function readAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestErrorLike | null }>,
  maxRows = 50_000,
): Promise<{ data: T[] | null; error: { code?: string; message: string } | null }> {
  const out: T[] = [];
  for (let from = 0; from < maxRows; from += PAGE_SIZE) {
    const to = Math.min(from + PAGE_SIZE - 1, maxRows - 1);
    const { data, error } = await fetchPage(from, to);
    if (error) return { data: null, error: { code: error.code, message: error.message ?? "Kesalahan database" } };
    const batch = data ?? [];
    out.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return { data: out, error: null };
}

export async function inChunks<K, T>(
  items: readonly K[],
  run: (chunk: K[]) => Promise<T[]>,
  chunkSize = IN_CHUNK_SIZE,
): Promise<T[]> {
  if (!items.length) return [];
  const out: T[] = [];
  for (let at = 0; at < items.length; at += chunkSize) {
    out.push(...await run(items.slice(at, at + chunkSize)));
  }
  return out;
}
