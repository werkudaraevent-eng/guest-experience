import "server-only";
import { DEFAULT_OPTIONS, type HostingOptions } from "@/lib/hosting/fields";
import type { CreateVisitInput, PatchVisitInput, SettingsInput } from "@/lib/hosting/schemas";
import { waNumber, type Visit } from "@/lib/hosting/visit";
import { ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import { canSee, forViewer, toVisit, type GuestRow, type LogRow, type VisitRow } from "./map";
import type { Viewer } from "./access";
import { hostingError } from "./store";

/*
 * Hosting's visits (8 Dec 2026): read, make and change, for the person who asks. Everyone signed in
 * sees every visit but only the owner and HR/GA read the guests and the detail (map.ts redacts);
 * only the owner and HR/GA change one. Each change leaves a line in the visit's history.
 */

const VISIT_COLUMNS = "id,owner_id,owner_name,title,visit_date,start_time,end_time,place,pic,mode,minisite,purpose,meal,meal_note,companions,first_visit,company,details,tv,ga_sent,status";
const GUEST_COLUMNS = "id,visit_id,sort_order,name,phone,contact,people,position,state,food";
const db = () => createPrivilegedClient();

async function assemble(rows: VisitRow[], viewer: Viewer): Promise<Visit[]> {
  if (rows.length === 0) return [];
  const ids = rows.map(row => row.id);
  const [guests, log] = await Promise.all([
    db().from("hosting_guests").select(GUEST_COLUMNS).in("visit_id", ids).limit(5000),
    db().from("hosting_log").select("visit_id,at,text").in("visit_id", ids).order("at").limit(20000),
  ]);
  if (guests.error) hostingError(guests.error);
  if (log.error) hostingError(log.error);
  const guestsOf = new Map<string, GuestRow[]>();
  for (const guest of (guests.data ?? []) as unknown as GuestRow[]) guestsOf.set(guest.visit_id, [...(guestsOf.get(guest.visit_id) ?? []), guest]);
  const logOf = new Map<string, LogRow[]>();
  for (const entry of (log.data ?? []) as unknown as LogRow[]) logOf.set(entry.visit_id, [...(logOf.get(entry.visit_id) ?? []), entry]);
  return rows.map(row => forViewer(viewer, row.owner_id, toVisit(row, guestsOf.get(row.id) ?? [], logOf.get(row.id) ?? [])));
}

/** Every visit that is not cancelled, the day before it is over to the next, newest day last. */
export async function listVisits(viewer: Viewer): Promise<Visit[]> {
  const { data, error } = await db().from("hosting_visits").select(VISIT_COLUMNS).eq("status", "aktif").order("visit_date").order("start_time").limit(1000);
  if (error) hostingError(error);
  return assemble((data ?? []) as unknown as VisitRow[], viewer);
}

async function rowOf(id: string): Promise<VisitRow> {
  const { data, error } = await db().from("hosting_visits").select(VISIT_COLUMNS).eq("id", id).maybeSingle();
  if (error) hostingError(error);
  const row = data as unknown as VisitRow | null;
  if (!row || row.status !== "aktif") throw new ServiceError(404, "Kunjungan tidak ditemukan. Muat ulang halaman.");
  return row;
}
export async function getVisit(viewer: Viewer, id: string): Promise<Visit> {
  return (await assemble([await rowOf(id)], viewer))[0];
}

export async function createVisit(viewer: Viewer, input: CreateVisitInput): Promise<Visit> {
  const visit = { title: input.title, date: input.date, time: input.time, endTime: input.endTime, place: input.place ?? "", pic: input.pic ?? "", mode: input.mode, minisite: input.minisite,
    company: input.carry?.company ?? "", firstVisit: input.carry?.firstVisit ?? "", details: input.carry?.details ?? {} };
  const guests = input.guests.map(guest => ({ name: guest.name, phone: guest.phone, phoneKey: waNumber(guest.phone) ?? "", contact: input.mode === "perusahaan" ? guest.contact ?? "" : "", people: input.mode === "perusahaan" ? guest.people ?? null : null, position: guest.position ?? "" }));
  const { data, error } = await db().rpc("hosting_create_visit", { p_owner: viewer.id, p_visit: visit, p_guests: guests });
  if (error) hostingError(error);
  return getVisit(viewer, String(data));
}

async function log(visitId: string, actorId: string, text: string) {
  const { error } = await db().from("hosting_log").insert({ visit_id: visitId, actor_id: actorId, text });
  if (error) hostingError(error);
}
async function setColumns(id: string, values: Record<string, unknown>) {
  const { error } = await db().from("hosting_visits").update({ ...values, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) hostingError(error);
}

const NOT_YOURS = "Hanya pembuat kunjungan dan tim HR/GA yang bisa mengubahnya.";

/** One change to a visit, by its owner or HR/GA. Returns the visit as the person now reads it. */
export async function patchVisit(viewer: Viewer, id: string, patch: PatchVisitInput): Promise<Visit> {
  const row = await rowOf(id);
  if (!canSee(viewer, row.owner_id)) throw new ServiceError(403, NOT_YOURS);
  switch (patch.kind) {
    case "event":
      await setColumns(id, { title: patch.title, visit_date: patch.date, start_time: patch.time, end_time: patch.endTime, place: patch.place, pic: patch.pic });
      await log(id, viewer.id, "Acara diubah"); break;
    case "extras":
      await setColumns(id, { purpose: patch.purpose, meal: patch.meal, meal_note: patch.mealNote, companions: patch.companions, company: patch.company, first_visit: patch.firstVisit });
      await log(id, viewer.id, "Tambahan diubah"); break;
    case "details":
      await setColumns(id, { details: { ...(row.details ?? {}), ...patch.details } });
      await log(id, viewer.id, "Detail kunjungan dilengkapi"); break;
    case "tv":
      await setColumns(id, { tv: { ...(row.tv ?? {}), ...patch.tv } });
      await log(id, viewer.id, "Layar TV diubah"); break;
    case "minisite":
      await setColumns(id, { minisite: patch.minisite });
      await log(id, viewer.id, "Halaman undangan diubah"); break;
    case "ga":
      if (!row.ga_sent) { await setColumns(id, { ga_sent: true }); await log(id, viewer.id, "Tim GA diberi tahu"); } break;
    case "cancel":
      await setColumns(id, { status: "batal" });
      await log(id, viewer.id, "Kunjungan dibatalkan"); break;
    case "guest-sent": {
      const { data, error } = await db().from("hosting_guests").select("name,state").eq("id", patch.guestId).eq("visit_id", id).maybeSingle();
      if (error) hostingError(error);
      const guest = data as { name: string; state: string } | null;
      if (!guest) throw new ServiceError(404, "Tamu tidak ditemukan. Muat ulang halaman.");
      // Only forward: a guest who opened the invitation never goes back to "terkirim".
      if (guest.state === "belum") {
        const { error: failed } = await db().from("hosting_guests").update({ state: "terkirim", sent_at: new Date().toISOString() }).eq("id", patch.guestId).eq("state", "belum");
        if (failed) hostingError(failed);
        await log(id, viewer.id, `Undangan dikirim ke ${guest.name}`);
      }
      break;
    }
  }
  // A cancelled visit is gone from the list; answer with what the person last saw.
  return patch.kind === "cancel" ? (await assemble([{ ...row, status: "batal" }], viewer))[0] : getVisit(viewer, id);
}

export async function getOptions(): Promise<HostingOptions> {
  const { data, error } = await db().from("hosting_settings").select("ga_group,relations,venues").eq("id", 1).maybeSingle();
  if (error) hostingError(error);
  const row = data as { ga_group: string; relations: string[]; venues: string[] } | null;
  return row ? { gaGroup: row.ga_group, relations: row.relations, venues: row.venues } : DEFAULT_OPTIONS;
}
export async function saveOptions(viewer: Viewer, input: SettingsInput): Promise<HostingOptions> {
  if (!viewer.manager) throw new ServiceError(403, "Pengaturan hanya untuk tim HR dan GA.");
  const { error } = await db().from("hosting_settings").upsert({ id: 1, ga_group: input.gaGroup, relations: input.relations, venues: input.venues, updated_at: new Date().toISOString() });
  if (error) hostingError(error);
  return getOptions();
}
