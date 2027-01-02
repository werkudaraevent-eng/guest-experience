import "server-only";
import { cache } from "react";
import { isTester, mainWamRolesOf } from "@/lib/main-wam/access";
import { demoViewer } from "@/lib/main-wam/demo";
import { roomNumber } from "@/lib/main-wam/peserta/saya";
import type { MainWamSettings, MainWamViewer, ViewerGroup, ViewerRoom } from "@/lib/main-wam/types";
import { callName } from "@/lib/pra-wam/call-name";
import { createPrivilegedClient } from "../supabase/admin";
import { currentMember, type Member } from "../pra-wam/session";
import { currentForm } from "../pra-wam/questionnaire";
import { sharedRead, shortWord } from "../shared-read";
import { demoPlaceFor, readDemoRole } from "./demo";
import { mainWamPeople } from "./people";
import { gateTesterIds, readMainWamSettings } from "./settings";
import { wamStaffIds } from "./staff";

/*
 * The signed-in person as Main WAM sees them: who (nama panggilan for colleagues, full name for
 * Profil), Main WAM's roles (BOD from the account, panitia from Panitia WAM; 20 Nov 2026, never Pra
 * WAM's committee or admin role), whether they test Main WAM, and their kelompok (once published). This is what
 * the gate reads on every page, API and prefetch, so it stays light (audit S5): the room (HR's
 * pairing) is read only by the screens that show it (viewerRoom). Read once per request. Every part
 * fails soft: a missing migration or a hiccup leaves that part null, never the page.
 */

type GroupRow = { id: string; number: number; name: string; mw_group_members: { employee_id: string; coordinator: boolean | null }[] | null };

/** Everyone's kelompok by person, one read for all who ask within a few seconds (shared-read.ts). Throws on a failure. */
const groupsByPerson = sharedRead(async (): Promise<Map<string, ViewerGroup>> => {
  const { data, error } = await createPrivilegedClient().from("mw_groups").select("id,number,name,mw_group_members(employee_id,coordinator)").limit(200);
  if (error) throw error;
  const out = new Map<string, ViewerGroup>();
  for (const { id, number, name, mw_group_members } of (data ?? []) as unknown as GroupRow[]) {
    const members = mw_group_members ?? [];
    for (const member of members) out.set(member.employee_id, { id, number, name, coordinator: member.coordinator === true, size: members.length });
  }
  return out;
});
/** Changes when a kelompok's name or its people do; the same read the screens draw it from. Throws on a failure. */
export async function viewerGroupsWord(): Promise<string> {
  return shortWord([...(await groupsByPerson())].map(([id, group]) => [id, group.number, group.name, group.coordinator]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
}
/** Whether someone is in a kelompok, published or not, from the same shared read: for showing only. Throws on a failure. */
export const inAnyGroup = async (employeeId: string): Promise<boolean> => (await groupsByPerson()).has(employeeId);
/** Admin changed the kelompok or who is in them: this server shows it at once. */
export const viewerGroupsChanged = () => groupsByPerson.clear();

/**
 * The person's kelompok, once the kelompok are published. `settings`: the gate's own read, so a route handler
 * (where cache() does not memoize) does not read the settings twice.
 */
export async function groupOf(employeeId: string, settings: Promise<MainWamSettings> = readMainWamSettings()): Promise<ViewerGroup | null> {
  if (!(await settings).groupsPublished) return null;
  const group = (await groupsByPerson()).get(employeeId);
  return group ? { ...group } : null;
}

/**
 * The person's room from HR's pairing (cq_stay_rooms of the current questionnaire), once HR has
 * published it, with everyone in it (any number) and the floor Main WAM adds. The number, floor and note
 * stay out until the admin shares the numbers at check-in (moduleConfig.nomorKamar, Admin → Kamar).
 */
async function roomOf(employeeId: string): Promise<ViewerRoom | null> {
  try {
    const form = await currentForm();
    if (!form || form.status === "draf") return null;
    const client = createPrivilegedClient();
    const [published, mine] = await Promise.all([
      client.from("cq_forms").select("rooms_published_at").eq("id", form.id).maybeSingle(),
      client.from("cq_stay_members").select("room_id").eq("form_id", form.id).eq("employee_id", employeeId).maybeSingle(),
    ]);
    if (published.error || !(published.data as { rooms_published_at: string | null } | null)?.rooms_published_at) return null;
    const roomId = (mine.data as { room_id: string } | null)?.room_id;
    if (mine.error || !roomId) return null;
    const [room, members, details, people, settings] = await Promise.all([
      client.from("cq_stay_rooms").select("id,name,kind").eq("id", roomId).maybeSingle(),
      client.from("cq_stay_members").select("employee_id").eq("form_id", form.id).eq("room_id", roomId),
      client.from("mw_stay_room_details").select("floor,note").eq("room_id", roomId).maybeSingle(),
      mainWamPeople(),
      readMainWamSettings(),
    ]);
    if (room.error || members.error || !room.data) return null;
    const detail = details.error ? null : (details.data as { floor: string; note: string } | null);
    const roomPeople = ((members.data ?? []) as { employee_id: string }[])
      .map(row => people.get(row.employee_id)).filter(person => !!person)
      .map(person => ({ id: person!.id, name: person!.name, department: person!.department, me: person!.id === employeeId, photo: person!.photo ?? null }))
      // The person first ("Rani (kamu)"), then by name.
      .sort((a, b) => Number(b.me) - Number(a.me) || a.name.localeCompare(b.name, "id"));
    const { id, name, kind } = room.data as { id: string; name: string; kind: string };
    if (!settings.moduleConfig.nomorKamar) return { id, name: null, kind, floor: "", note: "", people: roomPeople };
    return { id, name: roomNumber(name), kind, floor: detail?.floor ?? "", note: detail?.note ?? "", people: roomPeople };
  } catch { return null; }
}

/** The person's room (null before HR publishes it), once per request: for Saya, Kelompok & kamar, Perjalanan. */
export const viewerRoom = cache(roomOf);

/** Main WAM's view of a WAM member (the session is WAM's: same cookie, same checks); `room` is left null. */
export async function viewerOf(member: Member, listed: Promise<Set<string>> = gateTesterIds(), settings: Promise<MainWamSettings> = readMainWamSettings(), staff: Promise<Set<string>> = wamStaffIds()): Promise<MainWamViewer> {
  const [onList, onStaff, group, read] = await Promise.all([
    listed.then(ids => ids.has(member.id)).catch(() => false),
    staff.then(ids => ids.has(member.id)).catch(() => false),
    groupOf(member.id, settings).catch(() => null),
    settings.catch(() => null),
  ]);
  const roles = mainWamRolesOf(member.roles, onStaff);
  const base: MainWamViewer = {
    id: member.id,
    name: callName({ fullName: member.name, nickname: member.nickname }),
    fullName: member.name,
    department: member.department,
    position: member.position,
    photo: member.photo,
    roles,
    tester: isTester({ roles }, onList),
    group, room: null,
  };
  if (!read?.moduleConfig.demo) return base;
  // Mode demo: a penguji may be drawn as another role (the cookie from "Lihat sebagai"); everyone gets a
  // sample group while they have none. Their account's real roles stay in `demo.realRoles`, which the gate and the writers go by.
  const shown = demoViewer({ roles: base.roles, tester: base.tester }, base.tester ? await readDemoRole() : null);
  const drawn = { ...base, roles: shown.roles, demo: shown.demo };
  return { ...drawn, group: base.group ?? demoPlaceFor(drawn).group };
}

/**
 * The signed-in person in Main WAM, or null (nobody signed in). Does not check the gate: see gate.ts.
 * Pass the request's settings read (readMainWamSettings()) when there is one: the same promise in a
 * page (cached), and one read less in a route handler.
 */
export const mainWamViewer = cache(async (settings?: Promise<MainWamSettings>): Promise<MainWamViewer | null> => {
  // The penguji list, Panitia WAM and the kelompok do not depend on who it is: read them alongside the session.
  const listed = gateTesterIds().catch(() => new Set<string>());
  const staff = wamStaffIds();
  groupsByPerson().catch(() => undefined);
  const member = await currentMember();
  return member ? viewerOf(member, listed, settings, staff) : null;
});

/** Whether this member tests Main WAM (Panitia WAM, or on the list); light, without kelompok or room. */
export async function testsMainWam(member: Member): Promise<boolean> {
  const [listed, staff] = await Promise.all([gateTesterIds(), wamStaffIds()]);
  return isTester({ roles: mainWamRolesOf(member.roles, staff.has(member.id)) }, listed.has(member.id));
}
