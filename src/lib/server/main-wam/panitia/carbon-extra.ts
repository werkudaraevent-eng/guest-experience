import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { mainWamCan } from "@/lib/main-wam/access";
import { carbonExtraSchema, type CarbonExtra, type CarbonExtraBoard } from "@/lib/main-wam/panitia/carbon-extra";
import { ServiceError } from "../../config";
import { databaseError, validate } from "../../http";
import { sharedRead } from "../../shared-read";
import type { MainWamContext } from "../gate";
import { mainWamEventPeople, mainWamPeople } from "../people";
import { db, limitPerPerson } from "./common";

/*
 * Tambahan Jejak karbon on the server (owner, 29 Dec 2026: the panitia fill it in for everyone). One row of
 * pw_settings per entry (a table that is already there, so no migration), keyed "mwx_" and 32 random hex characters:
 * two panitia adding at once never overwrite each other. Panitia WAM only (the "kelola" action); participants see only the sum.
 */

const KEY = /^mwx_[0-9a-f]{32}$/;
const MAX_ENTRIES = 500;
const keyOf = (id: string) => `mwx_${id}`;
const missing = (error: { code?: string; message?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "") || /pw_settings/.test(error.message ?? "");
const idSchema = z.string().regex(/^[0-9a-f]{32}$/, "Catatan tidak ditemukan.");

/** A stored row as an entry; null when it does not read as one (it then counts for nothing). */
function entryOf(row: { key: string; value: unknown }): CarbonExtra | null {
  const value = row.value as { input?: unknown; by?: unknown; at?: unknown } | null;
  const input = carbonExtraSchema.safeParse(value?.input);
  if (!KEY.test(row.key) || !input.success) return null;
  return { id: row.key.slice(4), input: input.data, by: typeof value?.by === "string" ? value.by : "", at: typeof value?.at === "string" ? value.at : "" };
}

/** Every entry, newest first. Never throws: the event's total is still counted when they cannot be read. */
export async function carbonExtras(): Promise<{ list: CarbonExtra[]; storage: CarbonExtraBoard["storage"] }> {
  try {
    const { data, error } = await db().from("pw_settings").select("key,value").like("key", "mwx_%").limit(1000);
    if (error) return { list: [], storage: missing(error) ? "waiting" : "error" };
    const list = ((data ?? []) as { key: string; value: unknown }[]).flatMap(row => entryOf(row) ?? []);
    return { list: list.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id)), storage: "ok" };
  } catch { return { list: [], storage: "error" }; }
}

/** The same for everyone's card on Beranda, a few seconds old at most (shared-read.ts); throws when they could not be read, so that is not kept. */
export const shownExtras = sharedRead(async () => {
  const extras = await carbonExtras();
  if (extras.storage === "error") throw new Error("main-wam: tambahan jejak karbon tidak terbaca");
  return extras;
});

/** Panitia WAM: 404 for everyone else (nobody learns that it exists). */
function requireCarbonCommittee(context: MainWamContext): MainWamContext {
  if (!mainWamCan(context.viewer, "kelola")) throw new ServiceError(404, "Halaman tidak ditemukan.");
  return context;
}

/** What the panitia's screen shows: the entries with who wrote them, and between how many people they are shared. */
export async function carbonExtraBoard(context: MainWamContext): Promise<CarbonExtraBoard> {
  requireCarbonCommittee(context);
  const [{ list, storage }, names, people] = await Promise.all([carbonExtras(), mainWamPeople(), mainWamEventPeople()]);
  return { rows: list.map(({ by, ...entry }) => ({ ...entry, byName: names.get(by)?.name ?? "" })), people: people.accounts.length, storage };
}

const failWrite = (error: { code?: string; message: string }): never => {
  if (missing(error)) throw new ServiceError(503, "Penyimpanan Jejak karbon menunggu pembaruan sistem.");
  return databaseError(error);
};

/** Adds an entry. */
export async function addCarbonExtra(context: MainWamContext, body: unknown, now: Date): Promise<CarbonExtraBoard> {
  const { viewer } = requireCarbonCommittee(context);
  const input = validate(carbonExtraSchema, body);
  await limitPerPerson("karbon-tambahan", viewer.id, 120);
  const { list, storage } = await carbonExtras();
  if (storage === "ok" && list.length >= MAX_ENTRIES) throw new ServiceError(409, "Catatan sudah penuh. Gabungkan beberapa catatan dulu.");
  const { error } = await db().from("pw_settings").insert({ key: keyOf(randomBytes(16).toString("hex")), value: { input, by: viewer.id, at: now.toISOString() }, updated_at: now.toISOString() });
  if (error) failWrite(error);
  shownExtras.clear();
  return carbonExtraBoard(context);
}

/** Changes an entry that is there; 404 when someone removed it meanwhile (never brought back). */
export async function changeCarbonExtra(context: MainWamContext, id: unknown, body: unknown, now: Date): Promise<CarbonExtraBoard> {
  const { viewer } = requireCarbonCommittee(context);
  const key = keyOf(validate(idSchema, id));
  const input = validate(carbonExtraSchema, body);
  await limitPerPerson("karbon-tambahan", viewer.id, 120);
  const { data, error } = await db().from("pw_settings").update({ value: { input, by: viewer.id, at: now.toISOString() }, updated_at: now.toISOString() }).eq("key", key).select("key");
  if (error) failWrite(error);
  shownExtras.clear();
  if (!data?.length) throw new ServiceError(404, "Catatan ini sudah dihapus.");
  return carbonExtraBoard(context);
}

/** Removes an entry; one that is already gone is fine. */
export async function removeCarbonExtra(context: MainWamContext, id: unknown): Promise<CarbonExtraBoard> {
  const { viewer } = requireCarbonCommittee(context);
  const key = keyOf(validate(idSchema, id));
  await limitPerPerson("karbon-tambahan", viewer.id, 120);
  const { error } = await db().from("pw_settings").delete().eq("key", key);
  if (error) failWrite(error);
  shownExtras.clear();
  return carbonExtraBoard(context);
}
