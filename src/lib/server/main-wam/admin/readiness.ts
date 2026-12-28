import "server-only";
import { CONTACTS_VISIBLE } from "@/lib/main-wam/contacts-switch";
import { cluesIn, cluesReady } from "@/lib/main-wam/gts-clue";
import { mainWamAdminPath } from "@/lib/routes";
import { createPrivilegedClient } from "../../supabase/admin";

/**
 * Admin WAM 2026 → Ringkasan, "Yang belum beres" (owner, 24 Dec 2026): what participants would miss today, counted
 * from the database, each with the page where it is filled in. A count that cannot be read is left out (never a guess).
 */
export type ReadinessItem = { key: string; title: string; note: string; href: string; done: boolean };

const db = () => createPrivilegedClient();

async function count(query: PromiseLike<{ count: number | null; error: unknown }>): Promise<number | null> {
  const { count: n, error } = await query;
  return error ? null : n ?? 0;
}

/** Colleagues of Guess the Person that can be guessed: a face and five clues. Null before the clues' migration. */
async function guessable(): Promise<{ all: number; ready: number } | null> {
  const { data, error } = await db().from("mw_gts_spots").select("image_key,clues").eq("category", "teman").eq("active", true).limit(500);
  if (error) return null;
  const people = (data ?? []) as { image_key: string | null; clues: unknown }[];
  return { all: people.length, ready: people.filter(person => person.image_key && cluesReady(cluesIn(person.clues))).length };
}

export async function readinessItems(): Promise<ReadinessItem[]> {
  const [sessions, noPic, spots, spotsNoPhoto, rides, ridesNoPhoto, roomsPublished, people] = await Promise.all([
    count(db().from("mw_sessions").select("id", { count: "exact", head: true }).eq("status", "terbit")),
    count(db().from("mw_sessions").select("id", { count: "exact", head: true }).eq("status", "terbit").is("contact_id", null)),
    count(db().from("mw_gts_spots").select("id", { count: "exact", head: true })),
    count(db().from("mw_gts_spots").select("id", { count: "exact", head: true }).or("image_key.is.null,image_key.eq.")),
    count(db().from("mw_wahana_rides").select("id", { count: "exact", head: true })),
    count(db().from("mw_wahana_rides").select("id", { count: "exact", head: true }).or("image_key.is.null,image_key.eq.")),
    count(db().from("cq_forms").select("id", { count: "exact", head: true }).not("rooms_published_at", "is", null)),
    guessable(),
  ]);
  const items: ReadinessItem[] = [];
  if (CONTACTS_VISIBLE && sessions !== null && noPic !== null && sessions > 0) items.push({
    key: "pic", title: "PIC tiap sesi", href: mainWamAdminPath.rundown, done: noPic === 0,
    note: noPic === 0 ? `Semua ${sessions} sesi punya PIC.` : `${noPic} dari ${sessions} sesi belum punya PIC.`,
  });
  if (spots !== null && spotsNoPhoto !== null && spots > 0) items.push({
    key: "spot", title: "Foto spot Guess the Spot", href: mainWamAdminPath.game, done: spotsNoPhoto === 0,
    note: spotsNoPhoto === 0 ? `Semua ${spots} spot sudah berfoto.` : `${spotsNoPhoto} dari ${spots} spot belum berfoto. Game belum bisa dimainkan.`,
  });
  if (people) items.push({
    key: "clue", title: "Orang dan clue Guess the Person", href: mainWamAdminPath.game, done: people.ready > 0 && people.ready === people.all,
    note: people.ready > 0 && people.ready === people.all ? `${people.ready} orang siap ditebak.`
      : people.ready > 0 ? `${people.ready} dari ${people.all} orang siap. Yang lain belum punya foto wajah atau lima clue.` : "Belum ada orang dengan foto wajah dan lima clue. Game belum bisa dimainkan.",
  });
  if (rides !== null && ridesNoPhoto !== null && rides > 0) items.push({
    key: "wahana", title: "Foto wahana", href: mainWamAdminPath.game, done: ridesNoPhoto === 0,
    note: ridesNoPhoto === 0 ? `Semua ${rides} wahana sudah berfoto.` : `${ridesNoPhoto} dari ${rides} wahana belum berfoto.`,
  });
  if (roomsPublished !== null) items.push({
    key: "kamar", title: "Pembagian kamar", href: mainWamAdminPath.rooms, done: roomsPublished > 0,
    note: roomsPublished > 0 ? "Sudah terbit untuk peserta." : "Belum terbit. Peserta melihat \"Kamar belum diterbitkan\".",
  });
  return items;
}
