import "server-only";
import { makeGuestCode } from "@/lib/hosting/code";
import { DEFAULT_OPTIONS, type HostingOptions } from "@/lib/hosting/fields";
import { DEFAULT_MEALS, LEGACY_MEALS, mealKeys, settleMeals, type MealOption } from "@/lib/hosting/meals";
import type { CreateVisitInput, PatchVisitInput, SettingsInput } from "@/lib/hosting/schemas";
import { MAX_GUESTS, waNumber, type Visit } from "@/lib/hosting/visit";
import { ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import { canSee, forViewer, toVisit, type GuestRow, type LogRow, type VisitRow } from "./map";
import type { Viewer } from "./access";
import { hostingError, noCodeColumn, withoutCode } from "./store";
import { forgetPhotos } from "./photos";
import { isGuestPhotoAddress, keyOfAddress, photoAddressesOf, removedPhotoKeys } from "@/lib/hosting/photo-store";

/*
 * Hosting's visits (8 Dec 2026): read, make and change, for the person who asks. Everyone signed in
 * sees every visit but only the owner and HR/GA read the guests and the detail (map.ts redacts);
 * only the owner and HR/GA change one. Each change leaves a line in the visit's history.
 */

/** Postgres' unique violation, and how often a guest's short address is drawn again when two random parts meet. */
const CLASH = "23505";
const CODE_TRIES = 4;

const VISIT_COLUMNS = "id,owner_id,owner_name,title,visit_date,start_time,end_time,place,pic,mode,minisite,purpose,meal,meal_note,companions,first_visit,company,details,tv,ga_sent,status";
const GUEST_COLUMNS = "id,visit_id,sort_order,name,phone,contact,people,position,state,food,token,code,rsvp,reply";
const db = () => createPrivilegedClient();

async function assemble(rows: VisitRow[], viewer: Viewer): Promise<Visit[]> {
  if (rows.length === 0) return [];
  const ids = rows.map(row => row.id);
  const readGuests = (columns: string) => db().from("hosting_guests").select(columns).in("visit_id", ids).limit(5000);
  const [first, log] = await Promise.all([
    readGuests(GUEST_COLUMNS),
    db().from("hosting_log").select("visit_id,at,text").in("visit_id", ids).order("at").limit(20000),
  ]);
  const guests = noCodeColumn(first.error) ? await readGuests(withoutCode(GUEST_COLUMNS)) : first;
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
/**
 * Today's visits for the lobby TV, whole (not redacted): the TV module takes only what the screen shows.
 * Before the migration, or on any fault, none: the TV never fails because of Hosting.
 */
export async function visitsOfDay(date: string): Promise<Visit[]> {
  try {
    const { data, error } = await db().from("hosting_visits").select(VISIT_COLUMNS).eq("status", "aktif").eq("visit_date", date).order("start_time").limit(50);
    if (error || !data?.length) return [];
    return await assemble(data as unknown as VisitRow[], { id: "", name: "", manager: true });
  } catch { return []; }
}
export async function getVisit(viewer: Viewer, id: string): Promise<Visit> {
  return (await assemble([await rowOf(id)], viewer))[0];
}

/** A visit whole, for its BEO: only for its owner and HR/GA (a stranger is refused, not shown the redacted one). */
export async function visitForBeo(viewer: Viewer, id: string): Promise<Visit> {
  const row = await rowOf(id);
  if (!canSee(viewer, row.owner_id)) throw new ServiceError(403, "BEO hanya untuk pembuat kunjungan dan tim HR/GA.");
  return getVisit(viewer, id);
}

export async function createVisit(viewer: Viewer, input: CreateVisitInput): Promise<Visit> {
  const visit = { title: input.title, date: input.date, time: input.time, endTime: input.endTime, place: input.place ?? "", pic: input.pic ?? "", mode: input.mode, minisite: input.minisite,
    company: input.carry?.company ?? "", firstVisit: input.carry?.firstVisit ?? "", details: input.carry?.details ?? {} };
  // Each guest gets a short address (maju1012-k7q2mx); on the rare clash of two random parts the codes are drawn again.
  let result: { data: unknown; error: { message?: string; code?: string } | null } = { data: null, error: null };
  for (let attempt = 0; attempt < CODE_TRIES; attempt++) {
    const guests = input.guests.map(guest => ({ name: guest.name, phone: guest.phone, phoneKey: waNumber(guest.phone) ?? "", contact: input.mode === "perusahaan" ? guest.contact ?? "" : "", people: guest.people ?? null, position: guest.position ?? "", code: makeGuestCode(guest.name, input.date) }));
    result = await db().rpc("hosting_create_visit", { p_owner: viewer.id, p_visit: visit, p_guests: guests });
    if (!result.error || result.error.code !== CLASH) break;
  }
  if (result.error) hostingError(result.error);
  return getVisit(viewer, String(result.data));
}

async function log(visitId: string, actorId: string, text: string) {
  const { error } = await db().from("hosting_log").insert({ visit_id: visitId, actor_id: actorId, text });
  if (error) hostingError(error);
}
async function setColumns(id: string, values: Record<string, unknown>) {
  const { error } = await db().from("hosting_visits").update({ ...values, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) hostingError(error);
}

async function guestOf(visitId: string, guestId: string): Promise<{ name: string; state: string }> {
  const { data, error } = await db().from("hosting_guests").select("name,state").eq("id", guestId).eq("visit_id", visitId).maybeSingle();
  if (error) hostingError(error);
  if (!data) throw new ServiceError(404, "Tamu tidak ditemukan. Muat ulang halaman.");
  return data as { name: string; state: string };
}

const NOT_YOURS = "Hanya pembuat kunjungan dan tim HR/GA yang bisa mengubahnya.";

/** Refuses anyone but the visit's owner and HR/GA (and a visit that is gone), before something is kept for it (a photo). */
export async function assertCanChange(viewer: Viewer, id: string): Promise<void> {
  const row = await rowOf(id);
  if (!canSee(viewer, row.owner_id)) throw new ServiceError(403, NOT_YOURS);
}

/**
 * Removes photos a person chose and then did not keep, by their addresses. Only this visit's own photos, and never one the
 * screen still uses: what is saved decides, whatever the browser says. Answers how many were removed.
 */
export async function discardUnusedPhotos(viewer: Viewer, id: string, srcs: readonly string[]): Promise<number> {
  const row = await rowOf(id);
  if (!canSee(viewer, row.owner_id)) throw new ServiceError(403, NOT_YOURS);
  const used = new Set(photoAddressesOf(row.tv));
  const keys = removedPhotoKeys(srcs.filter(src => !used.has(src)), [], id);
  await forgetPhotos(keys);
  return keys.length;
}

/** One change to a visit, by its owner or HR/GA. Returns the visit as the person now reads it. */
export async function patchVisit(viewer: Viewer, id: string, patch: PatchVisitInput): Promise<Visit> {
  const row = await rowOf(id);
  if (!canSee(viewer, row.owner_id)) throw new ServiceError(403, NOT_YOURS);
  switch (patch.kind) {
    case "event":
      await setColumns(id, { title: patch.title, visit_date: patch.date, start_time: patch.time, end_time: patch.endTime, place: patch.place, pic: patch.pic });
      await log(id, viewer.id, "Acara diubah"); break;
    case "extras":
      // A meal no longer offered is refused, unless the visit already had it (an option removed since keeps its old visits).
      const had = mealKeys(row.meal ?? "");
      const added = mealKeys(patch.meal).filter(key => !had.includes(key));
      if (added.length && (await getOptions().then(options => added.some(key => !options.meals.some(meal => meal.key === key))))) {
        throw new ServiceError(422, "Pilihan makanan itu sudah tidak ada. Muat ulang halaman, lalu pilih lagi.", { meal: ["Pilihan makanan sudah tidak ada."] });
      }
      await setColumns(id, { purpose: patch.purpose, meal: patch.meal, meal_note: patch.mealNote, companions: patch.companions, company: patch.company, first_visit: patch.firstVisit });
      await log(id, viewer.id, "Tambahan diubah"); break;
    case "details":
      await setColumns(id, { details: { ...(row.details ?? {}), ...patch.details } });
      await log(id, viewer.id, "Detail kunjungan dilengkapi"); break;
    case "tv":
    {
      // A TV photo kept here must be this visit's own: another visit's photo is not for this screen to point at.
      if (photoAddressesOf(patch.tv).some(address => isGuestPhotoAddress(address) && !keyOfAddress(address, id))) throw new ServiceError(422, "Foto itu bukan milik kunjungan ini. Pilih fotonya lagi.", { photos: ["Foto bukan milik kunjungan ini."] });
      const next = { ...(row.tv ?? {}), ...patch.tv };
      await setColumns(id, { tv: next });
      // A photo the screen no longer uses is removed from storage (the change is already kept: a left-over file only costs space).
      await forgetPhotos(removedPhotoKeys(photoAddressesOf(row.tv), photoAddressesOf(next), id));
      await log(id, viewer.id, "Layar TV diubah"); break;
    }
    case "minisite":
      await setColumns(id, { minisite: patch.minisite });
      await log(id, viewer.id, "Halaman undangan diubah"); break;
    case "ga":
      if (!row.ga_sent) { await setColumns(id, { ga_sent: true }); await log(id, viewer.id, "Tim GA diberi tahu"); } break;
    case "cancel":
      await setColumns(id, { status: "batal" });
      // A cancelled visit is never on the TV again: its photos are not kept.
      await forgetPhotos(removedPhotoKeys(photoAddressesOf(row.tv), [], id));
      await log(id, viewer.id, "Kunjungan dibatalkan"); break;
    case "guest-sent": {
      const guest = await guestOf(id, patch.guestId);
      // Only forward: a guest who opened the invitation never goes back to "terkirim".
      if (guest.state === "belum") {
        const { error: failed } = await db().from("hosting_guests").update({ state: "terkirim", sent_at: new Date().toISOString() }).eq("id", patch.guestId).eq("state", "belum");
        if (failed) hostingError(failed);
        await log(id, viewer.id, `Undangan dikirim ke ${guest.name}`);
      }
      break;
    }
    case "guest-arrived": {
      const guest = await guestOf(id, patch.guestId);
      if (guest.state !== "hadir") {
        const { error } = await db().from("hosting_guests").update({ state: "hadir", arrived_at: new Date().toISOString() }).eq("id", patch.guestId);
        if (error) hostingError(error);
        await log(id, viewer.id, `${guest.name} tiba`);
      }
      break;
    }
    case "guest-remove": {
      const guest = await guestOf(id, patch.guestId);
      const { count, error: counting } = await db().from("hosting_guests").select("id", { count: "exact", head: true }).eq("visit_id", id);
      if (counting) hostingError(counting);
      if ((count ?? 0) <= 1) throw new ServiceError(422, "Kunjungan perlu paling sedikit satu tamu. Batalkan kunjungan kalau tidak jadi.");
      const { error } = await db().from("hosting_guests").delete().eq("id", patch.guestId);
      if (error) hostingError(error);
      await log(id, viewer.id, `${guest.name} dihapus dari tamu`);
      break;
    }
    case "guest-add": {
      const { data, error } = await db().from("hosting_guests").select("sort_order").eq("visit_id", id).order("sort_order", { ascending: false }).limit(1);
      if (error) hostingError(error);
      const rows = (data ?? []) as { sort_order: number }[];
      const next = (rows[0]?.sort_order ?? -1) + 1;
      if (next >= MAX_GUESTS) throw new ServiceError(422, `Paling banyak ${MAX_GUESTS} tamu dalam satu kunjungan.`);
      const { guest } = patch;
      const company = row.mode === "perusahaan";
      let failed: { message?: string; code?: string } | null = null;
      for (let attempt = 0; attempt < CODE_TRIES; attempt++) {
        const values = { visit_id: id, sort_order: next, name: guest.name, phone: guest.phone, phone_key: waNumber(guest.phone) ?? "",
          contact: company ? guest.contact ?? "" : "", people: company ? guest.people ?? null : null, position: guest.position ?? "" };
        ({ error: failed } = await db().from("hosting_guests").insert({ ...values, code: makeGuestCode(guest.name, row.visit_date) }));
        if (noCodeColumn(failed)) ({ error: failed } = await db().from("hosting_guests").insert(values));
        if (!failed || failed.code !== CLASH) break;
      }
      if (failed) hostingError(failed);
      await log(id, viewer.id, `${guest.name} ditambahkan sebagai tamu`);
      break;
    }
  }
  // A cancelled visit is gone from the list; answer with what the person last saw.
  return patch.kind === "cancel" ? (await assemble([{ ...row, status: "batal" }], viewer))[0] : getVisit(viewer, id);
}

/** Migration 202612100003: the meal options and the floor-plan rooms of Pengaturan. */
export const MEALS_ROOMS_MIGRATION = "202612100003_hosting_meals_rooms.sql";
/** The settings' meals or venue_rooms column is not there yet (before 202612100003): Hosting reads the rest and the built-in meals. */
export const noOptionColumns = (error: { code?: string; message?: string } | null | undefined): boolean =>
  !!error && ["42703", "PGRST204"].includes(error.code ?? "") && /meals|venue_rooms/.test(error.message ?? "");
type OptionsRow = { ga_group: string; relations: string[]; venues: string[]; meals?: unknown; venue_rooms?: string[] | null };
/** The kept list as the app reads it: a list that is not one (or empty) is the built-in one. */
function mealsOf(value: unknown): MealOption[] {
  if (!Array.isArray(value)) return DEFAULT_MEALS;
  const items = value.filter((item): item is { key?: string; name: string; description?: string } => !!item && typeof item === "object" && typeof (item as { name?: unknown }).name === "string")
    .map(item => ({ key: typeof item.key === "string" ? item.key : undefined, name: item.name, description: typeof item.description === "string" ? item.description : "" }));
  return items.length ? settleMeals(items) : DEFAULT_MEALS;
}

export async function getOptions(): Promise<HostingOptions> {
  const read = (columns: string) => db().from("hosting_settings").select(columns).eq("id", 1).maybeSingle();
  const first = await read("ga_group,relations,venues,meals,venue_rooms");
  // Before migration 202612100003: the three meals the visits table still takes, and no rooms from the plan.
  const legacy = noOptionColumns(first.error);
  const { data, error } = legacy ? await read("ga_group,relations,venues") : first;
  if (error) hostingError(error);
  const row = data as unknown as OptionsRow | null;
  if (!row) return legacy ? { ...DEFAULT_OPTIONS, meals: LEGACY_MEALS } : DEFAULT_OPTIONS;
  return { gaGroup: row.ga_group, relations: row.relations, venues: row.venues, meals: legacy ? LEGACY_MEALS : mealsOf(row.meals), venueRooms: legacy ? [] : row.venue_rooms ?? [] };
}
export async function saveOptions(viewer: Viewer, input: SettingsInput): Promise<HostingOptions> {
  if (!viewer.manager) throw new ServiceError(403, "Pengaturan hanya untuk tim HR dan GA.");
  // A client from before 10 Dec 2026 sends no meals or rooms: those stay as they are.
  const kept = input.meals && input.venueRooms ? null : await getOptions();
  const meals = input.meals ?? kept?.meals ?? DEFAULT_MEALS;
  const venueRooms = input.venueRooms ?? kept?.venueRooms ?? [];
  const base = { id: 1, ga_group: input.gaGroup, relations: input.relations, venues: input.venues, updated_at: new Date().toISOString() };
  const { error } = await db().from("hosting_settings").upsert({ ...base, meals, venue_rooms: venueRooms });
  if (error && !noOptionColumns(error)) hostingError(error);
  if (error) {
    const { error: legacyError } = await db().from("hosting_settings").upsert(base);
    if (legacyError) hostingError(legacyError);
    const sameMeals = JSON.stringify(meals) === JSON.stringify(LEGACY_MEALS);
    if (!sameMeals || venueRooms.length) throw new ServiceError(503, `Pilihan makanan dan ruang dari denah menunggu migrasi ${MEALS_ROOMS_MIGRATION}. Isian lain sudah tersimpan.`);
  }
  return getOptions();
}
