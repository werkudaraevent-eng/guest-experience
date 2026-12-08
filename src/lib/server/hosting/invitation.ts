import "server-only";
import type { Invitation } from "@/lib/hosting/invitation";
import type { GuestAnswerInput } from "@/lib/hosting/schemas";
import type { FoodAnswer, Minisite, Rsvp } from "@/lib/hosting/visit";
import { ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import { hostingError } from "./store";

/*
 * A guest's own invitation (8 Dec 2026): what /k/<token> shows and what the guest sends back. The
 * token alone is the key, so a guest sees only their own line of one visit: never the other guests,
 * a phone number, the owner's notes or the history. What the guest answers is written to the
 * guest's own row and leaves a line in the visit's history (the owner and HR/GA read both).
 */

type Row = {
  id: string; visit_id: string; name: string; people: number | null; state: string; food: FoodAnswer | null; rsvp: "" | Rsvp;
  hosting_visits: { title: string; visit_date: string; start_time: string; end_time: string; place: string; pic: string; mode: "orang" | "perusahaan"; minisite: Minisite; status: string } | null;
};
const db = () => createPrivilegedClient();
const NOT_FOUND = "Undangan tidak ditemukan. Minta tautan baru dari yang mengundang Anda.";

async function rowOf(token: string): Promise<Row> {
  const { data, error } = await db().from("hosting_guests")
    .select("id,visit_id,name,people,state,food,rsvp,hosting_visits(title,visit_date,start_time,end_time,place,pic,mode,minisite,status)")
    .eq("token", token).maybeSingle();
  if (error) hostingError(error);
  const row = data as unknown as Row | null;
  if (!row || !row.hosting_visits || row.hosting_visits.status !== "aktif") throw new ServiceError(404, NOT_FOUND);
  return row;
}
export function present(row: Row): Invitation {
  const visit = row.hosting_visits!;
  return {
    guest: row.name, ...(row.people ? { people: row.people } : {}), mode: visit.mode,
    title: visit.title, date: visit.visit_date, time: visit.start_time, endTime: visit.end_time, place: visit.place, host: visit.pic, minisite: visit.minisite,
    ...(row.rsvp ? { rsvp: row.rsvp } : {}), ...(row.food ? { food: row.food } : {}),
  };
}
async function log(visitId: string, text: string) {
  const { error } = await db().from("hosting_log").insert({ visit_id: visitId, text });
  if (error) hostingError(error);
}

/** The invitation, read only (a link preview in WhatsApp reads it too, so reading never marks it opened). */
export async function readInvitation(token: string): Promise<Invitation> {
  return present(await rowOf(token));
}

/** What the guest sends: opened the page, can/cannot come, the food answer. Returns the invitation as it now stands. */
export async function answerInvitation(token: string, input: GuestAnswerInput): Promise<Invitation> {
  const row = await rowOf(token);
  const now = new Date().toISOString();
  // Opening, or any answer, moves a guest on to "dibuka" once; never back from "hadir".
  const wasOpened = row.state !== "belum" && row.state !== "terkirim";
  const open = async () => {
    if (wasOpened) return;
    const { error } = await db().from("hosting_guests").update({ state: "dibuka", opened_at: now }).eq("id", row.id).in("state", ["belum", "terkirim"]);
    if (error) hostingError(error);
    await log(row.visit_id, `${row.name} membuka undangan`);
  };
  if (input.kind === "open") {
    await open();
  } else if (input.kind === "rsvp") {
    const { error } = await db().from("hosting_guests").update({ rsvp: input.answer, rsvp_at: now }).eq("id", row.id);
    if (error) hostingError(error);
    await open();
    await log(row.visit_id, `${row.name} ${input.answer === "ya" ? "bisa hadir" : "tidak bisa hadir"}`);
  } else {
    if (row.hosting_visits!.minisite !== "lengkap") throw new ServiceError(422, "Undangan ini tidak menanyakan makanan.");
    const { error } = await db().from("hosting_guests").update({ food: input.food }).eq("id", row.id);
    if (error) hostingError(error);
    await open();
    await log(row.visit_id, `${row.name} mengisi jawaban makanan`);
  }
  return readInvitation(token);
}
