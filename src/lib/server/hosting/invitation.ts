import "server-only";
import type { Invitation } from "@/lib/hosting/invitation";
import type { FoodAnswer, Minisite } from "@/lib/hosting/visit";
import type { AccessNeed, Dietary } from "@/lib/types";
import type { rsvpSchema } from "@/lib/validation";
import type { z } from "zod";
import { ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import { hostingError, noCodeColumn, withoutCode } from "./store";

/*
 * A guest's own invitation (8 Dec 2026): what /k/<token> shows and what the guest sends back. The
 * token alone is the key, so a guest sees only their own line of one visit: never the other guests,
 * a phone number, the owner's notes or the history. What the guest answers is written to the
 * guest's own row and leaves a line in the visit's history (the owner and HR/GA read both).
 */

type Reply = { organization?: string; partySize?: number; companions?: string[]; access?: AccessNeed[]; accessOther?: string } | null;
type Row = {
  id: string; visit_id: string; code?: string | null; name: string; people: number | null; state: string; food: FoodAnswer | null; rsvp: "" | "ya" | "tidak"; rsvp_at: string | null; reply: Reply;
  hosting_visits: { title: string; visit_date: string; start_time: string; end_time: string; place: string; pic: string; company: string; mode: "orang" | "perusahaan"; minisite: Minisite; status: string } | null;
};
const db = () => createPrivilegedClient();
const NOT_FOUND = "Undangan tidak ditemukan. Minta tautan baru dari yang mengundang Anda.";
const COLUMNS = "id,visit_id,code,name,people,state,food,rsvp,rsvp_at,reply,hosting_visits(title,visit_date,start_time,end_time,place,pic,company,mode,minisite,status)";

/** The key is the short address or the long token; the page says nothing about which one exists. */
async function rowOf(key: string): Promise<Row> {
  const byToken = /^[0-9a-f]{32}$/.test(key);
  let { data, error } = await db().from("hosting_guests").select(COLUMNS).eq(byToken ? "token" : "code", key).maybeSingle();
  // Before the short addresses exist (202612090001) only the long token can name a guest.
  if (noCodeColumn(error)) {
    if (!byToken) throw new ServiceError(404, NOT_FOUND);
    ({ data, error } = await db().from("hosting_guests").select(withoutCode(COLUMNS)).eq("token", key).maybeSingle());
  }
  if (error) hostingError(error);
  const row = data as unknown as Row | null;
  if (!row || !row.hosting_visits || row.hosting_visits.status !== "aktif") throw new ServiceError(404, NOT_FOUND);
  return row;
}

export function present(token: string, row: Row): Invitation {
  const visit = row.hosting_visits!;
  const reply = row.reply ?? {};
  return {
    token: row.code ?? token, guestId: row.id, guest: row.name, ...(row.people ? { people: row.people } : {}), mode: visit.mode,
    title: visit.title, date: visit.visit_date, time: visit.start_time, endTime: visit.end_time, place: visit.place, host: visit.pic, company: visit.company, minisite: visit.minisite,
    answer: !row.rsvp ? null : {
      attendance: row.rsvp === "ya" ? "yes" : "no", organization: reply.organization ?? "", partySize: reply.partySize ?? 1, companions: reply.companions ?? [],
      dietary: (row.food?.needs ?? []) as Dietary[], allergy: row.food?.allergy ?? "", other: row.food?.other ?? "", access: reply.access ?? [], accessOther: reply.accessOther ?? "", at: row.rsvp_at ?? "",
    },
  };
}
async function log(visitId: string, text: string) {
  const { error } = await db().from("hosting_log").insert({ visit_id: visitId, text });
  if (error) hostingError(error);
}

/** The invitation, read only (a link preview in WhatsApp reads it too, so reading never marks it opened). */
export async function readInvitation(token: string): Promise<Invitation> {
  return present(token, await rowOf(token));
}

/** Moves a guest on to "dibuka" once (never back from "hadir"), with a line in the history. */
async function open(row: Row, now: string) {
  if (row.state !== "belum" && row.state !== "terkirim") return;
  const { error } = await db().from("hosting_guests").update({ state: "dibuka", opened_at: now }).eq("id", row.id).in("state", ["belum", "terkirim"]);
  if (error) hostingError(error);
  await log(row.visit_id, `${row.name} membuka undangan`);
}

/** The guest's browser says the page was shown. A token that is not one is answered the same way, so it never says what exists. */
export async function markOpened(token: string): Promise<void> {
  let row: Row;
  try { row = await rowOf(token); } catch (error) { if (error instanceof ServiceError && error.status === 404) return; throw error; }
  await open(row, new Date().toISOString());
}

type Rsvp = z.infer<typeof rsvpSchema>;
/** What the guest sends from the confirmation: can they come, with whom, and what they cannot eat. Returns the id the page keeps. */
export async function saveRsvp(token: string, payload: Rsvp): Promise<{ id: string }> {
  const row = await rowOf(token);
  const now = new Date().toISOString();
  const coming = payload.attendance === "yes";
  const food: FoodAnswer | null = !coming ? null : {
    needs: payload.dietary,
    ...(payload.dietary.includes("allergy") && payload.allergy_details ? { allergy: payload.allergy_details } : {}),
    ...(payload.dietary.includes("other") && payload.dietary_other ? { other: payload.dietary_other } : {}),
  };
  const reply = { organization: payload.organization, partySize: payload.party_size, companions: payload.companion_names, access: payload.access, accessOther: payload.access_other };
  const { error } = await db().from("hosting_guests").update({ rsvp: coming ? "ya" : "tidak", rsvp_at: now, food, reply }).eq("id", row.id);
  if (error) hostingError(error);
  await open(row, now);
  await log(row.visit_id, `${row.name} ${coming ? `bisa hadir${payload.party_size > 1 ? ` (${payload.party_size} orang)` : ""}` : "tidak bisa hadir"}`);
  return { id: row.id };
}
