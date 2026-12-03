import "server-only";
import { cookies } from "next/headers";
import { DEVICE_COOKIE, isDeviceId, type AdminRole } from "@/lib/admin-token";
import { beoSummary, emptyBeo, type BeoAction, type BeoRevision, type BeoState, type BeoStatus } from "@/lib/beo";
import { emptyBrief, readBrief, type BriefGuest, type BriefRelation, type BriefState, type HostingBrief } from "@/lib/hosting-brief";
import { canOpenExistingEvent } from "./admin-session";
import { PLAN_SPOTS } from "@/lib/pra-wam/floor-plan";
import { listRooms } from "./pra-wam/appraisal";
import { createPrivilegedClient } from "./supabase/admin";
import { readAdminEvent } from "./events";
import { listAllRsvps } from "./responses";
import { databaseError } from "./http";
import { ServiceError } from "./config";

const MIGRATION = "202610210001_event_beo.sql";
const notMigrated = (error: { code?: string; message?: string }) =>
  ["42P01", "PGRST205", "42883", "PGRST202"].includes(error.code ?? "") || /event_beo|apply_beo_action/.test(error.message ?? "");

const toState = (row: Record<string, unknown> | null): BeoState => row ? {
  status: row.status as BeoStatus, prepared_count: (row.prepared_count as number | null) ?? null, notes: (row.notes as string) ?? "",
  version: (row.version as number) ?? 0, locked_at: (row.locked_at as string | null) ?? null, updated_at: (row.updated_at as string | null) ?? null,
} : emptyBeo;

/** The BEO and its revisions, newest first. Before the migration: an empty draft, read only. */
export async function getBeo(eventId: string): Promise<{ state: BeoState; revisions: BeoRevision[]; migrated: boolean }> {
  const client = createPrivilegedClient();
  const { data, error } = await client.from("event_beo").select("status,prepared_count,notes,version,locked_at,updated_at").eq("event_id", eventId).maybeSingle();
  if (error) { if (notMigrated(error)) return { state: emptyBeo, revisions: [], migrated: false }; databaseError(error); }
  const history = await client.from("event_beo_revisions").select("id,version,status,prepared_count,attending,reason,device_id,at").eq("event_id", eventId).order("version", { ascending: false }).limit(50);
  if (history.error) databaseError(history.error);
  return { state: toState(data), revisions: (history.data ?? []) as BeoRevision[], migrated: true };
}

export type BeoInput = { action: BeoAction; version: number; prepared_count: number | null; notes?: string; reason?: string };

/** One step of the flow, recorded with this browser's device ID and the attending count now. */
export async function applyBeo(eventId: string, input: BeoInput, attending: number, role: AdminRole): Promise<BeoState> {
  const device = (await cookies()).get(DEVICE_COOKIE)?.value;
  const { data, error } = await createPrivilegedClient().rpc("apply_beo_action", {
    p_event_id: eventId, p_action: input.action, p_expected_version: input.version,
    p_prepared_count: input.prepared_count, p_notes: input.notes ?? null, p_reason: input.reason ?? "",
    p_attending: attending, p_device_id: device && isDeviceId(device) ? device : null, p_role: role,
  });
  if (error) {
    if (notMigrated(error)) throw new ServiceError(503, `BEO menunggu migrasi ${MIGRATION}.`);
    databaseError(error);
  }
  return toState(data as Record<string, unknown>);
}

const BRIEF_MIGRATION = "202610270001_hosting_brief.sql";
const briefNotMigrated = (error: { code?: string; message?: string }) =>
  ["42P01", "PGRST205", "42883", "PGRST202"].includes(error.code ?? "") || /event_hosting_brief|save_hosting_brief/.test(error.message ?? "");

/** The hosting brief and its version. Before the migration: an empty brief, read only. */
export async function getBrief(eventId: string): Promise<BriefState> {
  const { data, error } = await createPrivilegedClient().from("event_hosting_brief").select("brief,version").eq("event_id", eventId).maybeSingle();
  if (error) { if (briefNotMigrated(error)) return { brief: emptyBrief(), version: 0, migrated: false }; databaseError(error); }
  return { brief: readBrief(data?.brief), version: (data?.version as number | undefined) ?? 0, migrated: true };
}

/** Saves the brief unless someone else saved it after `version` was read. */
export async function saveBrief(eventId: string, brief: HostingBrief, version: number): Promise<BriefState> {
  const { data, error } = await createPrivilegedClient().rpc("save_hosting_brief", { p_event_id: eventId, p_brief: brief, p_expected_version: version });
  if (error) {
    if (briefNotMigrated(error)) throw new ServiceError(503, `Brief tamu menunggu migrasi ${BRIEF_MIGRATION}.`);
    databaseError(error);
  }
  const row = data as { brief: unknown; version: number };
  return { brief: readBrief(row.brief), version: row.version, migrated: true };
}

/** Event, RSVP summary, BEO state and hosting brief together, as the BEO page, print page and PDF need them. */
export async function loadBeo(eventId: string) {
  const event = await readAdminEvent(eventId);
  if (!event) return null;
  const [beo, rsvps, brief] = await Promise.all([getBeo(eventId), listAllRsvps(eventId), getBrief(eventId)]);
  return { event, ...beo, brief, summary: beoSummary(event, rsvps, beo.state.locked_at) };
}

/** An earlier visit of a guest, found by WhatsApp number in another event's brief. */
export type PastVisit = {
  phone: string; event_id: string; title: string; starts_at: string | null;
  guest: Omit<BriefGuest, "phone">; relation: BriefRelation | ""; history: string; food_likes: string; interests: string; comfort: string;
};

/**
 * Earlier visits of these numbers, newest first, one per number: only from events this admin may
 * open, never the event being edited. Before the brief migration, none.
 */
export async function findPastVisits(eventId: string, phones: string[]): Promise<PastVisit[]> {
  const wanted = [...new Set(phones)].filter(phone => /^628\d{8,11}$/.test(phone)).slice(0, 10);
  if (!wanted.length) return [];
  const client = createPrivilegedClient();
  const found: PastVisit[] = [];
  for (const phone of wanted) {
    const { data, error } = await client.from("event_hosting_brief").select("event_id,brief,updated_at")
      .contains("brief", { guests: [{ phone }] }).neq("event_id", eventId).order("updated_at", { ascending: false }).limit(5);
    if (error) { if (briefNotMigrated(error)) return []; databaseError(error); }
    for (const row of data ?? []) {
      const id = row.event_id as string;
      if (!(await canOpenExistingEvent(id))) continue;
      const event = await readAdminEvent(id);
      if (!event) continue;
      const brief = readBrief(row.brief);
      const guest = brief.guests.find(item => item.phone === phone);
      if (!guest) continue;
      found.push({
        phone, event_id: id, title: event.title, starts_at: event.starts_at ?? null,
        guest: { name: guest.name, preferred: guest.preferred, position: guest.position },
        relation: brief.relation, history: brief.history, food_likes: brief.food_likes, interests: brief.interests, comfort: brief.comfort,
      });
      break;
    }
  }
  return found;
}

/** Spots on the office plan that are not a place to eat, or have only a number. */
const notForMeals = (label: string) => /^ruang \d+$/i.test(label) || /mushola/i.test(label);

/**
 * Places to eat for the brief's picker: the named spots on the office plan (Pra WAM's floor plan)
 * and the WAM rooms the super admin added, each once. Without the WAM rooms (not migrated or
 * unreachable) the plan's spots alone.
 */
export async function mealPlaceOptions(): Promise<string[]> {
  const fromPlan = Object.values(PLAN_SPOTS).map(spot => spot.label);
  let fromRooms: string[] = [];
  try { fromRooms = (await listRooms()).map(room => room.name); } catch { fromRooms = []; }
  const seen = new Set<string>();
  return [...fromPlan, ...fromRooms].map(label => label.trim()).filter(label => {
    const key = label.toLowerCase();
    if (!label || notForMeals(label) || seen.has(key)) return false;
    seen.add(key); return true;
  });
}
