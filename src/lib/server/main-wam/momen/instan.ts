import "server-only";
import { INSTAN_GAP_MAX, INSTAN_GAP_MINUTES, instanGapMinutes } from "@/lib/main-wam/momen/filters";
import type { InstanPeek } from "@/lib/main-wam/momen/types";
import { ServiceError } from "../../config";
import { createPrivilegedClient } from "../../supabase/admin";
import { mwFail, type DbError } from "../errors";
import type { MainWamContext } from "../gate";
import { mainWamSettingsState, writeSettingsColumns } from "../settings";
import { listFeed } from "./feed";

/*
 * Instan has photos of its own (owner, 28 Dec 2026): mw_photos.instan, never in the Timeline and never the other way.
 * Anyone may send one, with a pause only when Admin set one (instanGapMinutes); it carries no sign, status, tags or comments, only reactions. Until the
 * migration below has run nothing is an Instan: the screen says it waits and an Instan is not taken (503).
 */

export const INSTAN_MIGRATION = "202612280020_main_wam_instan_terpisah.sql";
const db = () => createPrivilegedClient();

/** When this person may send their next Instan (ISO), or null: now. */
export async function nextInstanAt(ownerId: string, gapMinutes: number, now = new Date()): Promise<string | null> {
  const { data, error } = await db().from("mw_photos").select("created_at").eq("owner_id", ownerId).eq("instan", true)
    .order("created_at", { ascending: false }).limit(1);
  if (error) mwFail(error as DbError, INSTAN_MIGRATION);
  const last = Date.parse(((data ?? []) as { created_at: string }[])[0]?.created_at ?? "");
  const next = last + gapMinutes * 60_000;
  return Number.isFinite(next) && next > now.getTime() ? new Date(next).toISOString() : null;
}

/** 429 while the pause since the person's last Instan run (the phone's queue tries again by itself). */
export async function requireInstanGap(context: MainWamContext, now = new Date()): Promise<void> {
  const gapMinutes = instanGapMinutes(context.settings.moduleConfig);
  if (!gapMinutes) return;
  const next = await nextInstanAt(context.viewer.id, gapMinutes, now);
  if (!next) return;
  const minutes = Math.max(1, Math.ceil((Date.parse(next) - now.getTime()) / 60_000));
  throw new ServiceError(429, `Instan berikutnya bisa dikirim ${minutes} menit lagi.`);
}

/** Admin → Misi → Pengaturan: the minutes between two Instan of one person. Counts at once, also for the last one sent. */
export async function saveInstanGap(minutes: number): Promise<number> {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > INSTAN_GAP_MAX) throw new ServiceError(400, "Jeda belum benar.");
  const { instanJeda: _old, ...rest } = (await mainWamSettingsState()).moduleConfig;
  void _old;
  await writeSettingsColumns({ module_config: minutes === INSTAN_GAP_MINUTES ? rest : { ...rest, instanJeda: minutes } });
  return minutes;
}

/** Which of these photos are Instan; none before the migration. */
export async function instanAmong(ids: readonly string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const { data, error } = await db().from("mw_photos").select("id").in("id", [...ids]).eq("instan", true);
  return new Set(error ? [] : ((data ?? []) as { id: string }[]).map(row => row.id));
}

const PEEK_PAGE = 20;
const PEEK_THUMBS = 3;
/** The corner of the Timeline that opens Instan: others' photos not seen yet (or the newest ones) and how many. Null before the migration. */
export async function instanPeek(context: MainWamContext): Promise<InstanPeek | null> {
  const fresh = await listFeed(context, { view: "instan", session: null, mode: "baru", limit: PEEK_PAGE });
  if (!fresh.migrated) return null;
  // The person's own unseen Instan lead the list; they are not news to them.
  const others = fresh.items.filter(item => !item.mine);
  const unseen = Math.max(0, fresh.total - (fresh.items.length - others.length));
  if (others.length) return { unseen, thumbs: others.slice(0, PEEK_THUMBS) };
  const all = await listFeed(context, { view: "instan", session: null, mode: "semua", limit: PEEK_THUMBS });
  return { unseen: 0, thumbs: all.items };
}
