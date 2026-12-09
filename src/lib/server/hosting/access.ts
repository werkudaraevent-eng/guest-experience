import "server-only";
import { isHostingManager } from "@/lib/hosting/access";
import { currentAdmin } from "../admin-actor";
import { createPrivilegedClient } from "../supabase/admin";
import type { Member } from "../pra-wam/session";

/*
 * Who may do what in Hosting (8 Dec 2026). Everybody signed in sees the visits and makes their
 * own; only the owner and HR/GA (a manager) see a visit's guests and detail, and change it.
 * A manager is whoever's job is HR or General Affair (position or department in Data karyawan), or
 * holds the 'hosting' admin grant, or is signed in as the super admin on this browser (9 Dec 2026: the super admin runs every app and has no
 * employee row, so the job and the grant could never say yes). Unknown (no table yet, a database hiccup) is no.
 */

async function holdsHostingGrant(employeeId: string): Promise<boolean> {
  const { data, error } = await createPrivilegedClient().from("admin_grants").select("apps").eq("employee_id", employeeId).maybeSingle();
  if (error || !data) return false;
  return ((data as { apps: string[] | null }).apps ?? []).includes("hosting");
}

/** The super admin's session, when this browser has one beside the employee login. */
async function isSuperAdmin(): Promise<boolean> {
  try { return (await currentAdmin())?.kind === "super"; } catch { return false; }
}

export async function isManager(member: Member): Promise<boolean> {
  if (isHostingManager(member)) return true;
  if (await isSuperAdmin()) return true;
  return holdsHostingGrant(member.id);
}

/** What one request knows about its person: who they are and whether they run Admin. */
export type Viewer = { id: string; name: string; manager: boolean };
export async function viewerOf(member: Member): Promise<Viewer> {
  return { id: member.id, name: member.name, manager: await isManager(member) };
}
