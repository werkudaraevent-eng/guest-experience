import "server-only";
import type { GroupPatchInput } from "@/lib/main-wam/admin/group-moves";
import type { MwGroup } from "@/lib/main-wam/types";
import { listGroupsReal } from "../read";
import { mainWamAttendees, mainWamPeople } from "../people";
import { renameGroup, setGroupCoordinator } from "../admin/groups";

/*
 * K09 Kelompok on the server (KONTRAK 49): the kelompok and the people panitia can put in them. Panitia see nama panggilan
 * and department (never the full name). Writes are Admin's own functions (one place for the rules: one kelompok per person,
 * one koordinator, no shared names, moves all or nothing); the route only checks that the person may.
 */

/** Someone panitia can see in a kelompok or put in one. `attendee`: has a WAM account and is not BOD, so they can be offered a kelompok. */
export type GroupPerson = { id: string; name: string; department: string; attendee: boolean };
export type GroupsBoard = { groups: MwGroup[]; people: GroupPerson[]; migrated: boolean };

export async function groupsBoard(): Promise<GroupsBoard> {
  const [{ data: groups, migrated }, people, attendees] = await Promise.all([listGroupsReal(), mainWamPeople(), mainWamAttendees()]);
  const attending = new Set(attendees);
  const wanted = new Set([...attending, ...groups.flatMap(group => group.members.map(member => member.employeeId))]);
  const list: GroupPerson[] = [];
  for (const id of wanted) {
    const person = people.get(id);
    if (person) list.push({ id, name: person.name, department: person.department, attendee: attending.has(id) });
  }
  list.sort((a, b) => a.name.localeCompare(b.name, "id"));
  return { groups, people: list, migrated };
}

/** A name, who leads, or both: the name first, then the koordinator; answers the whole list of kelompok again. */
export async function changeGroup(id: string, patch: GroupPatchInput): Promise<{ groups: MwGroup[] }> {
  let answer: { groups: MwGroup[] } | null = null;
  if (patch.name !== undefined) answer = await renameGroup(id, patch.name);
  if (patch.coordinatorId !== undefined) answer = await setGroupCoordinator(id, patch.coordinatorId);
  return answer!;
}
