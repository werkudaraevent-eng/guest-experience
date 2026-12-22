import "server-only";
import { GROUP_NAME_FIXED, type GroupPatchInput } from "@/lib/main-wam/admin/group-moves";
import type { MwGroup } from "@/lib/main-wam/types";
import { listGroupsReal } from "../read";
import { mainWamAttendees, mainWamPeople } from "../people";
import { ServiceError } from "../../config";
import { setGroupCoordinator } from "../admin/groups";

/*
 * K09 Kelompok on the server (KONTRAK 49): the kelompok and the people panitia can put in them. Panitia see nama panggilan
 * and department (never the full name). Writes are Admin's own functions (one place for the rules: one kelompok per person,
 * one koordinator, fixed names, moves all or nothing); the route only checks that the person may.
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

/** Who leads (null: nobody); answers the whole list of kelompok again. A patch with a name is refused whole: names are fixed. */
export async function changeGroup(id: string, patch: GroupPatchInput): Promise<{ groups: MwGroup[] }> {
  if (patch.name !== undefined || patch.coordinatorId === undefined) throw new ServiceError(409, GROUP_NAME_FIXED);
  return setGroupCoordinator(id, patch.coordinatorId);
}
