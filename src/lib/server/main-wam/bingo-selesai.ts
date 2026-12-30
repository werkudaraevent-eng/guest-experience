import "server-only";
import { after } from "next/server";
import { isNavigatorPosition } from "@/lib/main-wam/navigator";
import { mainWamPath } from "@/lib/routes";
import { createPrivilegedClient } from "../supabase/admin";
import { trySendMainWamNote } from "./notes";
import { mainWamEventPeople } from "./people";

/*
 * "Kelompok 1 OPUS selesai di BNS" (owner, 30 Dec 2026): when a kelompok's last square turns sah, whoever runs the
 * event on the ground (Panitia WAM and every Navigator WAM) hears it on the phone, and so does the whole kelompok.
 */
const db = () => createPrivilegedClient();
/** An approval taken back and given again within this time does not ring everyone twice; a rehearsal days before does not silence the event. */
const ONCE_MS = 6 * 3_600_000;

/** Panitia WAM and the Navigator WAM (the same people as the action "lapangan" in access.ts). */
async function fieldPeople(): Promise<string[]> {
  const [{ panitia, bod }, { data }] = await Promise.all([mainWamEventPeople(), db().from("employees").select("id,position").eq("active", true).ilike("position", "intern%").limit(500)]);
  const navigators = ((data ?? []) as { id: string; position: string | null }[]).filter(row => isNavigatorPosition(row.position ?? "") && !bod.has(row.id)).map(row => row.id);
  return [...new Set([...panitia, ...navigators])];
}

async function send(groupId: string, missions: number, now: number): Promise<void> {
  const [{ data: group }, { data: members }] = await Promise.all([
    db().from("mw_groups").select("number,name").eq("id", groupId).maybeSingle(),
    db().from("mw_group_members").select("employee_id").eq("group_id", groupId).limit(200),
  ]);
  if (!group) return;
  const { number, name } = group as { number: number; name: string };
  const title = `Kelompok ${number} ${name} selesai di BNS`;
  const { data: told } = await db().from("pw_announcements").select("id").eq("title", title).gte("created_at", new Date(now - ONCE_MS).toISOString()).limit(1);
  if (told?.length) return;
  const field = await fieldPeople();
  const own = ((members ?? []) as { employee_id: string }[]).map(row => row.employee_id).filter(id => !field.includes(id));
  const common = { kind: "kuis" as const, by: null, tag: `bns-selesai-${groupId}`, pushTtl: 3600 };
  await Promise.all([
    field.length ? trySendMainWamNote({ ...common, title, body: `Semua ${missions} misinya sudah sah.`, to: { people: field, label: "Panitia dan Navigator WAM" }, link: mainWamPath.gameResults("bingo", number) }) : 0,
    own.length ? trySendMainWamNote({ ...common, title: "Misi BNS kalian selesai", body: `Kelompok ${name} menyelesaikan semua ${missions} misi. Panitia sudah diberi tahu.`, to: { people: own, label: `Kelompok ${number} ${name}` }, link: mainWamPath.game("night-bingo") }) : 0,
  ]);
}

/** After the reply, and never in the way of the approval that finished the board. */
export async function noteBingoFinished(groupId: string, missions: number, now = Date.now()): Promise<void> {
  const quiet = () => send(groupId, missions, now).catch(() => undefined);
  try { after(quiet); } catch { await quiet(); }
}
