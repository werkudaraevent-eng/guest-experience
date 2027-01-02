import "server-only";
import { cache } from "react";
import { GATHER_MIGRATION } from "@/lib/main-wam/titik";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing } from "./errors";

/**
 * The titik kumpul that is on now, or null; once per request. Its own file: the schedule's version word reads it too, and
 * titik.ts clears that word. Throws on a failed read (the word must not look changed then); before the migration it is null.
 */
export const openGather = cache(async (): Promise<{ id: string; name: string } | null> => {
  const { data, error } = await createPrivilegedClient().from("mw_gather_runs").select("id,mw_gather_points(name)")
    .is("closed_at", null).gt("closes_at", new Date().toISOString()).limit(1);
  if (error) { if (mwMissing(error)) return null; mwFail(error, GATHER_MIGRATION); }
  const row = data?.[0] as { id: string; mw_gather_points: { name: string } | { name: string }[] | null } | undefined;
  const point = Array.isArray(row?.mw_gather_points) ? row?.mw_gather_points[0] : row?.mw_gather_points;
  return row && point ? { id: row.id, name: point.name } : null;
});
