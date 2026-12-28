import "server-only";
import { mwMissing, type DbError } from "./errors";

/**
 * A read that also asks for the columns of a migration that may not have run yet: without them it asks
 * again for the ones that were always there, and `fresh` says which of the two answered. A table that is
 * not there at all still answers its error.
 */
export async function readNewColumns<T extends { error: unknown }>(read: (columns: string) => PromiseLike<T>, base: string, added: string): Promise<T & { fresh: boolean }> {
  const full = await read(`${base},${added}`);
  if (!full.error || !mwMissing(full.error as DbError)) return { ...full, fresh: !full.error };
  return { ...(await read(base)), fresh: false };
}

/** The same for a write: without the new columns it saves the ones that were always there. */
export async function withNewColumns<T extends { error: unknown }>(added: Record<string, unknown>, write: (added: Record<string, unknown>) => PromiseLike<T>): Promise<T> {
  const full = await write(added);
  return full.error && mwMissing(full.error as DbError) ? write({}) : full;
}
