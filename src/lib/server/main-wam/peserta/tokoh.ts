import "server-only";
import { teamRoleOf } from "@/lib/main-wam/peran-tim";
import type { TokohEntry } from "@/lib/main-wam/tokoh";
import { cardSummary } from "@/lib/pra-wam/card-face";
import { galleryOf } from "../../pra-wam/colleagues";
import { mbtiOf } from "../../pra-wam/invitation-seats";
import { currentForm } from "../../pra-wam/questionnaire";
import type { MainWamContext } from "../gate";
import { mainWamPeople } from "../people";
import { listGroups } from "../read";

/*
 * Tokoh teman: everyone with a numbered card, in number order as Pra WAM's gallery, each with their MBTI type and role in
 * the team. Only the card's front goes out (cardSummary). The answers come one person at a time, when a card is opened.
 */
export async function loadTokoh({ viewer, settings }: MainWamContext): Promise<TokohEntry[]> {
  const form = await currentForm();
  if (!form) return [];
  const [{ entries }, people, groups] = await Promise.all([
    galleryOf(form), mainWamPeople(),
    // The roles are extra: without them the cards still show.
    settings.groupsPublished ? listGroups().then(read => read.data).catch(() => []) : [],
  ]);
  const mbti = await mbtiOf(entries.map(entry => entry.employeeId)).catch(() => new Map<string, string>());
  const roles = new Map(groups.flatMap(group => group.members.map(member => [member.employeeId, teamRoleOf(member.teamRole)] as const)));
  return entries.flatMap(({ employeeId, card }) => {
    const person = people.get(employeeId);
    return person?.active ? [{
      id: person.id, name: person.name, department: person.department, photo: person.photo ?? null, me: person.id === viewer.id,
      mbti: mbti.get(employeeId) ?? null, role: roles.get(employeeId) ?? null, card: cardSummary(card),
    }] : [];
  });
}
