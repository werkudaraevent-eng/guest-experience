import "server-only";
import { encodeCursor } from "@/lib/main-wam/momen/filters";
import { ID_PAGE, noIds, type IdPage } from "@/lib/main-wam/unduh/ids";
import { createPrivilegedClient } from "../../supabase/admin";
import { mwFail, mwMissing, type DbError } from "../errors";
import type { MainWamContext } from "../gate";

/*
 * "Pilih semua" and "Unduh semua" in Galeri → Fotoku (docs/main-wam/KONTRAK.md, keputusan 46): the ids and capture times of ALL of the person's
 * own photos, any status, newest first, 500 a page (the grid itself shows 30 at a time). One light query, no addresses: the cursor is the
 * Fotoku list's own ("s~<visible_at>~<id>", exactly as the database wrote it). Before the Momen tables exist: an empty, not-migrated list.
 */

const db = () => createPrivilegedClient();

export async function listOwnIds(context: MainWamContext, input: { cursor?: { at: string; id: string } | null; limit?: number } = {}): Promise<IdPage> {
  const limit = Math.min(Math.max(input.limit ?? ID_PAGE, 1), ID_PAGE);
  let query = db().from("mw_photos").select("id,taken_at,visible_at").eq("owner_id", context.viewer.id);
  if (input.cursor) query = query.or(`visible_at.lt.${input.cursor.at},and(visible_at.eq.${input.cursor.at},id.lt.${input.cursor.id})`);
  const { data, error } = await query.order("visible_at", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
  if (error) { if (mwMissing(error)) return noIds(false); mwFail(error as DbError); }
  const rows = (data ?? []) as { id: string; taken_at: string; visible_at: string }[];
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  let total: number | null = null;
  if (!input.cursor) {
    const counted = await db().from("mw_photos").select("id", { count: "exact", head: true }).eq("owner_id", context.viewer.id);
    total = counted.error ? page.length : counted.count ?? page.length;
  }
  return {
    items: page.map(row => ({ id: row.id, takenAt: row.taken_at, bytes: null })),
    next: rows.length > limit && last ? encodeCursor("semua", last.visible_at, last.id) : null,
    total, migrated: true,
  };
}
