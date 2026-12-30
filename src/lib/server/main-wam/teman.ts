import "server-only";
import { teamRoleOf } from "@/lib/main-wam/peran-tim";
import { PUBLISHED_ANSWER_KEYS, type Teman, type TemanScope } from "@/lib/main-wam/teman";
import type { MainWamViewer } from "@/lib/main-wam/types";
import { cardSummary } from "@/lib/pra-wam/card-face";
import { profileOf } from "@/lib/pra-wam/figure-profiles";
import { galleryOf, startersOf } from "../pra-wam/colleagues";
import { mbtiOf } from "../pra-wam/invitation-seats";
import { currentForm } from "../pra-wam/questionnaire";
import { mainWamPeople } from "./people";
import { listGroups } from "./read";
import { readMainWamSettings } from "./settings";
import { viewerRoom } from "./viewer";

/*
 * The colleagues Moxy may talk about, with only what lib/main-wam/teman.ts publishes: startersOf keeps to answers marked
 * `rekan` of people who finished the kuesioner, and only the listed questions are asked for, so no other answer is read.
 */

/** Real people only: Mode demo's made-up ones have no uuid. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** People per read: with every published answer of each, one read stays under the database's 1,000 rows. */
const CHUNK = 60;

async function idsIn(viewer: MainWamViewer, scope: TemanScope): Promise<Set<string> | null> {
  if (scope === "sekamar") return new Set((await viewerRoom(viewer.id))?.people.map(person => person.id) ?? []);
  if (scope !== "kelompokku") return null;
  if (!viewer.group) return new Set();
  const groups = await listGroups();
  return new Set(groups.data.find(group => group.id === viewer.group?.id)?.members.map(member => member.employeeId) ?? []);
}

/** Who holds which role in their team; nobody before the kelompok are published. */
async function teamRoles(): Promise<Map<string, string | null>> {
  if (!(await readMainWamSettings()).groupsPublished) return new Map();
  return new Map((await listGroups()).data.flatMap(group => group.members.map(member => [member.employeeId, teamRoleOf(member.teamRole)] as const)));
}

export async function listTeman(viewer: MainWamViewer, scope: TemanScope): Promise<Teman[]> {
  const [people, within, form, roles] = await Promise.all([mainWamPeople(), idsIn(viewer, scope), currentForm(), teamRoles()]);
  const shown = [...people.values()].filter(person => person.active && UUID.test(person.id) && (!within || within.has(person.id)));
  const ids = shown.map(person => person.id);
  const names = new Map([...people.values()].map(person => [person.id, person.name]));
  const chunks = Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, index) => ids.slice(index * CHUNK, (index + 1) * CHUNK));
  const [mbti, gallery, ...answers] = await Promise.all([
    mbtiOf(ids),
    form ? galleryOf(form) : null,
    ...(form ? chunks.map(chunk => startersOf(form, chunk, names, PUBLISHED_ANSWER_KEYS.length, [...PUBLISHED_ANSWER_KEYS])) : []),
  ]);
  const given = new Map(answers.flatMap(part => [...part]));
  const tokoh = new Map(gallery?.entries.map(({ employeeId, card }) => {
    const { name, kind, tier } = cardSummary(card);
    return [employeeId, { name, kind, tier, about: card.figure ? profileOf(card.figure.key)?.who ?? null : null }];
  }));
  return shown.map(person => ({
    name: person.name, fullName: person.fullName, department: person.department, me: person.id === viewer.id,
    mbti: mbti.get(person.id) ?? null, role: roles.get(person.id) ?? null, tokoh: tokoh.get(person.id) ?? null, answers: given.get(person.id) ?? [],
  }));
}
