import "server-only";
import { PETA_MIGRATION } from "@/lib/main-wam/peta/resolve";
import { createPrivilegedClient } from "../../supabase/admin";
import { sharedRead } from "../../shared-read";
import { mwFail, mwMissing, type DbError } from "../errors";

/*
 * The map's tables (migration 202612150005): everything that reads or writes a row is here, so the rest of the code never
 * writes a query and the tests can stand in for this one file. A reader answers `migrated: false` (and no rows) while the
 * tables are not there yet; a writer says "menunggu pembaruan sistem" (503).
 */

const db = () => createPrivilegedClient();
const fail = (error: DbError): never => mwFail(error, PETA_MIGRATION);

type Raw = Record<string, unknown>;
const PLACE_COLUMNS = "id,category,name,address,lat,lng,phone,hours,note,maps_url,active,sort,source,taken_on,updated_at";

export type PlaceRows = { data: Raw[]; migrated: boolean };
export type CenterRow = { data: Raw | null; migrated: boolean };

export async function readPlaceRows(): Promise<PlaceRows> {
  const { data, error } = await db().from("mw_map_places").select(PLACE_COLUMNS).order("sort", { ascending: true }).order("name", { ascending: true }).limit(1000);
  if (error) { if (mwMissing(error)) return { data: [], migrated: false }; fail(error); }
  return { data: (data ?? []) as Raw[], migrated: true };
}

export async function readCenterRow(): Promise<CenterRow> {
  const { data, error } = await db().from("mw_map_center").select("id,name,lat,lng,updated_at").eq("id", 1).maybeSingle();
  if (error) { if (mwMissing(error)) return { data: null, migrated: false }; fail(error); }
  return { data: (data as Raw | null) ?? null, migrated: true };
}

/** For showing (the map, Beranda, a photo's place): one read for all who ask within a few seconds. Admin reads the rows themselves. */
export const shownPlaceRows = sharedRead(readPlaceRows);
export const shownCenterRow = sharedRead(readCenterRow);

export type PlaceWrite = {
  category?: string; name?: string; address?: string | null; lat?: number; lng?: number; phone?: string | null; hours?: string | null; note?: string | null;
  active?: boolean; sort?: number;
};

export async function insertPlaceRow(row: PlaceWrite & { id: string; category: string; name: string; lat: number; lng: number; sort: number }, actor: string): Promise<Raw> {
  const { data, error } = await db().from("mw_map_places").insert({ ...row, source: "panitia", taken_on: new Date().toISOString().slice(0, 10), updated_by: actor.slice(0, 120) }).select(PLACE_COLUMNS).single();
  if (error) return fail(error);
  shownPlaceRows.clear();
  return data as Raw;
}

/** Returns the changed row, or null when there is no such place. */
export async function updatePlaceRow(id: string, patch: PlaceWrite, actor: string): Promise<Raw | null> {
  const { data, error } = await db().from("mw_map_places").update({ ...patch, updated_at: new Date().toISOString(), updated_by: actor.slice(0, 120) }).eq("id", id).select(PLACE_COLUMNS).maybeSingle();
  if (error) return fail(error);
  shownPlaceRows.clear();
  return (data as Raw | null) ?? null;
}

export async function upsertCenterRow(input: { name: string; lat: number; lng: number }, actor: string): Promise<Raw> {
  const { data, error } = await db().from("mw_map_center").upsert({ id: 1, ...input, updated_at: new Date().toISOString(), updated_by: actor.slice(0, 120) }, { onConflict: "id" }).select("id,name,lat,lng,updated_at").single();
  if (error) return fail(error);
  shownCenterRow.clear();
  return data as Raw;
}
