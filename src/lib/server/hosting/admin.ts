import "server-only";
import { isHostingManager } from "@/lib/hosting/access";
import { currentAdmin } from "../admin-actor";
import { createPrivilegedClient } from "../supabase/admin";
import type { Viewer } from "./access";

/**
 * Who reads and changes Hosting from Journey Admin (9 Dec 2026): the super admin, or a personal admin
 * with the 'hosting' grant (the proxy and requireAdminPage/requireApiAdmin already turned everybody
 * else away by the address). They have no employee row, so they are a manager without an id: they see
 * every visit and own none.
 */
export async function adminViewer(): Promise<Viewer> {
  const actor = await currentAdmin();
  return { id: "", name: actor?.name ?? "Admin", manager: true };
}

/**
 * Who has the Admin menu in Hosting, for Pengaturan: employees whose job is HR or General Affair
 * (the same test as access.ts) and the ones with the 'hosting' grant. Unknown (no table yet, a database
 * hiccup) is an empty list, never a made-up one.
 */
export async function listManagers(): Promise<{ name: string; job: string }[]> {
  try {
    const client = createPrivilegedClient();
    const [people, grants] = await Promise.all([
      client.from("employees").select("id,full_name,position,department").eq("active", true).limit(2000),
      client.from("admin_grants").select("employee_id,apps"),
    ]);
    if (people.error) return [];
    const granted = new Set(((grants.data ?? []) as { employee_id: string; apps: string[] | null }[]).filter(row => (row.apps ?? []).includes("hosting")).map(row => row.employee_id));
    return ((people.data ?? []) as { id: string; full_name: string; position: string | null; department: string | null }[])
      .filter(person => granted.has(person.id) || isHostingManager(person))
      .map(person => ({ name: person.full_name, job: granted.has(person.id) && !isHostingManager(person) ? "Izin Admin Hosting" : person.position || person.department || "HR / GA" }))
      .sort((a, b) => a.name.localeCompare(b.name, "id"));
  } catch { return []; }
}
