import "server-only";
import { asSessionGroups, EMPTY_SESSION_GROUPS, SESSION_GROUPS_KEY, type MyGroup, type SessionGroups } from "@/lib/pra-wam/session-groups";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { peopleById } from "./tree-lighting";

const missing = (error: { code?: string }) => error.code === "42P01" || error.code === "PGRST205";

export async function sessionGroups(): Promise<SessionGroups> {
  const { data, error } = await createPrivilegedClient().from("pw_settings").select("value").eq("key", SESSION_GROUPS_KEY).maybeSingle();
  if (error) { if (missing(error)) return EMPTY_SESSION_GROUPS; databaseError(error); }
  return data ? asSessionGroups(data.value) : EMPTY_SESSION_GROUPS;
}

export async function saveSessionGroups(input: SessionGroups): Promise<void> {
  const { error } = await createPrivilegedClient().from("pw_settings").upsert({ key: SESSION_GROUPS_KEY, value: input, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) { if (missing(error)) throw new ServiceError(503, "Kelompok menunggu tabel pw_settings (migrasi 202611120001)."); databaseError(error); }
}

/**
 * A participant's group in one of these sessions: null when none of them is chosen. Before Umumkan (or when they are in no
 * group) the group is null and the page says it comes soon. A failure to read is no group card, never a broken page.
 */
export async function myGroupFor(sessionIds: readonly string[], employeeId: string): Promise<MyGroup | null> {
  const stored = await sessionGroups().catch(() => EMPTY_SESSION_GROUPS);
  if (!sessionIds.some(id => stored.sessionIds.includes(id))) return null;
  const base = { announced: stored.announced, dresscode: stored.dresscode, album: stored.album };
  const mine = stored.announced ? stored.groups.find(group => group.memberIds.includes(employeeId)) : undefined;
  if (!mine) return { ...base, group: null };
  const people = await peopleById().catch(() => new Map());
  const members = mine.memberIds.flatMap(id => { const person = people.get(id); return person ? [{ name: (person.fullName || person.name) as string, photo: (person.photo ?? null) as string | null, me: id === employeeId }] : []; });
  return { ...base, group: { name: mine.name, jobdesk: mine.jobdesk, dresscode: mine.dresscode, members } };
}
